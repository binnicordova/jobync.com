import type {InferenceSource} from "@/ai";
import type {JobFitInput} from "@/career/prompts/jobFitPrompts";
import type {CoverLetterDraft, JobAnalysis, ResumeDraft} from "@/models/job";
import type {UserResumeData} from "@/models/user";
import {
    type AnswerMemory,
    answerFromMemory,
    type PendingQuestion,
    questionKey,
    recall,
    toPending,
} from "../domain/answerMemory";
import {
    type Application,
    confirmSent,
    fail,
    failGate,
    type Handoff,
    handOff,
    type PostingRef,
    queueApplication,
    recordJudgement,
    recordLetter,
    resumeWithAnswers,
    STRETCH_QUESTION,
    sendAgain,
    startReading,
    startSubmitting,
} from "../domain/application";
import {DEFAULT_WEEKLY_BUDGET, remainingBudget} from "../domain/budget";
import {aimUp, isOneLevelUp} from "../domain/careerStep";
import {eligibilityGate, languageGate} from "../domain/eligibilityGate";
import type {FillStep, FormField} from "../domain/formFill";
import {applicantFacts, type DocumentKind, planFill} from "../domain/formFill";
import {type BoardRef, dedupeLeads, type Lead} from "../domain/lead";
import {boostFor, learn} from "../domain/learning";
import {payFloorOf, payNudge} from "../domain/pay";
import {guardPosting} from "../domain/postingGuard";
import {rankLeads, type SearchPlan} from "../domain/searchPlan";
import {
    answerFromStanding,
    notApplicableStep,
    reachOf,
    type StandingAnswers,
    standingFacts,
} from "../domain/standingAnswers";
import {
    decideBeforeFill,
    decideSubmit,
    type FillOutcome,
    type FormScan,
    isAskable,
    isConfirmationPage,
    pageMatchesPosting,
    type SubmitMode,
} from "../domain/submissionPolicy";
import type {JobBoardsPort} from "../infrastructure/jobBoardsClient";
import type {PageDriver} from "../infrastructure/pageDriver";
import {
    type AttachedFile,
    buildEnterCodeScript,
    buildFillScript,
    buildHighlightScript,
    buildRevealFormScript,
    buildScanScript,
    buildStateScript,
    buildSubmitScript,
} from "../infrastructure/pageScripts";
import type {
    LearnedAnswer,
    ModelAnswers,
    QuestionContext,
} from "./answerQuestions";
import {type CoverLetterText, coverLetterAsText} from "./planAndWrite";

export type Drafts = {
    readonly resume: ResumeDraft;
    readonly coverLetter: CoverLetterDraft;
    readonly letterBy: InferenceSource | undefined;
};

/** Everything the run needs from outside the domain. Faked in tests. */
export type ScoutPorts = {
    readonly plan: (
        data: UserResumeData
    ) => Promise<{plan: SearchPlan; source: InferenceSource | null}>;
    readonly discover: (
        plan: SearchPlan,
        signal: AbortSignal
    ) => Promise<{boards: BoardRef[]; fromSearch: number}>;
    readonly boards: JobBoardsPort;
    readonly triage: (
        input: JobFitInput,
        signal: AbortSignal
    ) => Promise<JobAnalysis>;
    readonly coverLetter: (
        input: {data: UserResumeData; analysis: JobAnalysis; posting: string},
        signal: AbortSignal
    ) => Promise<{letter: CoverLetterText; source: InferenceSource}>;
    /** Cloud tailoring, with the profile as-is when the cloud is unreachable. */
    readonly tailorResume: (
        analysis: JobAnalysis,
        url: string,
        data: UserResumeData
    ) => Promise<ResumeDraft>;
    readonly attachments: (
        drafts: Drafts,
        kinds: readonly DocumentKind[]
    ) => Promise<Partial<Record<DocumentKind, AttachedFile>>>;
    readonly page: PageDriver;
    /** The person's saved answers, read fresh for every form. */
    readonly memory: () => AnswerMemory;
    /** What they answered once at setup (authorization, salary, notices...). */
    readonly standing: () => StandingAnswers;
    /**
     * Waits for a verification code the application system sent after
     * Submit: read from notifications on Android when allowed, or pasted.
     * Null when none arrives in time.
     */
    readonly codes: (input: {
        since: number;
        hints: readonly string[];
        signal: AbortSignal;
    }) => Promise<string | null>;
    /**
     * Reads the page after Submit for a receipt in the employer's own words
     * (another language, unusual wording): a sentence quoted from the page,
     * or null. Optional; without it only the fixed phrases count.
     */
    readonly receipt?: (
        pageText: string,
        signal: AbortSignal
    ) => Promise<string | null>;
    /** Device model for paraphrased questions; writes "why us" answers. */
    readonly answer: (
        fields: readonly FormField[],
        context: QuestionContext,
        signal: AbortSignal
    ) => Promise<ModelAnswers>;
    readonly sleep: (ms: number, signal?: AbortSignal) => Promise<void>;
    readonly now: () => number;
};

export type ScoutSettings = {
    readonly mode: SubmitMode;
    /** False on the web: a browser can't submit another site's form. */
    readonly canSubmit: boolean;
    readonly weeklyBudget: number;
    /** Postings judged per run. */
    readonly maxLeads: number;
    /** Company boards read per run. */
    readonly maxBoards: number;
    /** How long each verdict stays on screen with its evidence marked. */
    readonly dwellMs: number;
};

export const DEFAULT_SETTINGS: ScoutSettings = {
    mode: "auto",
    canSubmit: true,
    weeklyBudget: DEFAULT_WEEKLY_BUDGET,
    maxLeads: 8,
    maxBoards: 10,
    dwellMs: 1600,
};

export type RunPhase =
    | "planning"
    | "discovering"
    | "reading"
    | "done"
    | "stopped"
    | "failed";

/** How far a run is through the postings it found. */
export type RunProgress = {readonly done: number; readonly total: number};

export type ScoutEvent =
    | {
          readonly type: "phase";
          readonly phase: RunPhase;
          readonly detail: string;
          readonly progress?: RunProgress;
      }
    | {
          readonly type: "plan";
          readonly plan: SearchPlan;
          readonly source: InferenceSource | null;
      }
    | {readonly type: "application"; readonly application: Application}
    | {readonly type: "drafts"; readonly id: string; readonly drafts: Drafts}
    /** A form waits for a security code; the panel shows how to give it. */
    | {
          readonly type: "code-needed";
          readonly id: string;
          readonly company: string;
      }
    | {readonly type: "code-done"; readonly id: string}
    /** Resume facts the model answered: remembered, so no model next time. */
    | {readonly type: "learned"; readonly answers: readonly LearnedAnswer[]}
    /** Questions this application waits for; the app asks them once. */
    | {
          readonly type: "questions";
          readonly id: string;
          readonly questions: readonly PendingQuestion[];
      };

class Stopped extends Error {}

const STRETCH_HANDOFF: Handoff = {
    reason: "stretch",
    detail: "A good fit with some gaps. You chose to send these yourself.",
};

const stretchQuestion = (): PendingQuestion => ({
    key: questionKey(STRETCH_QUESTION),
    question: STRETCH_QUESTION,
    kind: "radio",
    options: ["Yes", "No"],
    topic: "other",
});

const stretchPolicy = (
    memory: AnswerMemory,
    standing: StandingAnswers
): "yes" | "no" | "unknown" => {
    if (standing.stretchFrom !== null) return "yes";
    const answer = recall(memory, STRETCH_QUESTION)?.answer;
    if (!answer) return "unknown";
    return /^y/i.test(answer) ? "yes" : "no";
};

const SUBMIT_CONFIRM_ATTEMPTS = 8;

/** Times the form is read again for questions earlier answers revealed. */
const FOLLOW_UP_ROUNDS = 2;

/** Later results win: a field that failed and then took counts as filled. */
const mergeOutcomes = (first: FillOutcome, next: FillOutcome): FillOutcome => ({
    filled: [
        ...new Set([
            ...first.filled.filter((id) => !next.failed.includes(id)),
            ...next.filled,
        ]),
    ],
    failed: [
        ...new Set([
            ...first.failed.filter((id) => !next.filled.includes(id)),
            ...next.failed,
        ]),
    ],
});

/** Long enough for lists that load as you type: a few seconds each. */
const fillTimeout = (steps: readonly FillStep[]) =>
    Math.min(
        90_000,
        17_000 + 2_500 * steps.filter((step) => "choose" in step).length
    );

/**
 * Application service: one autopilot run, after ai-job-search's
 * /scrape → /rank → /apply pipeline, with every judgement made on the device
 * when it can be.
 *
 * plan (device) → discover boards (cloud search + seed list) → list postings
 * (public board APIs) → rank (deterministic) → for each: open it on screen,
 * guard and gate it, judge it (device), mark the evidence on the page, write
 * the letter (device) and tailor the resume (cloud), fill the form, and send
 * it when the policy allows. Anything only the person can do is handed to
 * them, never forced.
 */
export class ScoutRun {
    private applications: Application[];
    private readonly thisRun = new Set<string>();

    constructor(
        private readonly ports: ScoutPorts,
        private readonly settings: ScoutSettings,
        private readonly emit: (event: ScoutEvent) => void,
        known: readonly Application[]
    ) {
        this.applications = [...known];
    }

    async run(data: UserResumeData, signal: AbortSignal): Promise<void> {
        try {
            this.phase("planning", "Reading your resume for job titles");
            const planned = await this.ports.plan(data);
            this.check(signal);
            // The next level up from the resume's current title joins the plan.
            const plan = aimUp(planned.plan, data.profile.currentTitle);
            const source = planned.source;
            this.emit({type: "plan", plan, source});

            this.phase(
                "discovering",
                `Looking for ${plan.roles.slice(0, 2).join(" or ") || "roles"} openings`
            );
            const leads = await this.findLeads(plan, signal);
            if (leads.length === 0) {
                this.phase(
                    "done",
                    "No new postings match your resume right now."
                );
                return;
            }

            for (const [index, lead] of leads.entries()) {
                this.check(signal);
                this.phase(
                    "reading",
                    `Posting ${index + 1} of ${leads.length}: ${lead.title} at ${lead.company}`,
                    {done: index, total: leads.length}
                );
                await this.process(lead, data, signal);
            }
            this.phase("done", this.summary(), {
                done: leads.length,
                total: leads.length,
            });
        } catch (error) {
            if (error instanceof Stopped || signal.aborted) {
                this.phase("stopped", "Stopped. Nothing else will be sent.");
                return;
            }
            this.phase(
                "failed",
                error instanceof Error ? error.message : String(error)
            );
        }
    }

    /**
     * For an application handed to the person: open its form, fill what the
     * resume answers, and leave the remaining questions and the send button
     * to them. Never submits.
     */
    async prefill(
        application: Application,
        data: UserResumeData,
        drafts: Drafts,
        signal: AbortSignal
    ) {
        await this.ports.page.open(application.posting.applyUrl, signal);
        const scan = await this.scan(application.posting, signal);
        if (!scan || scan.loginWall || !scan.hasForm) return;
        const facts = applicantFacts(
            data.profile,
            data.resumeText,
            coverLetterAsText(drafts.coverLetter)
        );
        const plan = planFill(scan.fields, facts);
        const settled = answerFromStanding(
            [...plan.unanswered, ...(plan.optional ?? [])],
            this.ports.standing(),
            {
                postingLocation: application.posting.location,
                fullName: data.profile.fullName,
            }
        );
        const known = answerFromMemory(
            settled.unresolved,
            this.ports.memory(),
            {
                company: application.posting.company,
                resumeText: data.resumeText,
                place: application.posting.location,
            }
        );
        await this.fill(
            [...plan.steps, ...settled.steps, ...known.steps],
            drafts
        );
    }

    /**
     * Sends the applications that waited for answers the person has now
     * given. No judging or drafting again: the saved drafts go out as they
     * were written.
     */
    async resumeWaiting(
        waiting: readonly Application[],
        data: UserResumeData,
        drafts: Readonly<Record<string, Drafts>>,
        signal: AbortSignal
    ): Promise<void> {
        // A browser can't send another site's form; the phone will.
        if (!this.settings.canSubmit) return;
        const ready = waiting.filter((app) => drafts[app.id]);
        try {
            for (const [index, waitingApp] of ready.entries()) {
                this.check(signal);
                this.phase(
                    "reading",
                    `Sending with your answers ${index + 1} of ${ready.length}: ${waitingApp.posting.title} at ${waitingApp.posting.company}`
                );
                // An unconfirmed one comes here only when the person said
                // to send it again; the rest waited for answers or a code.
                let app = this.save(
                    waitingApp.handoff?.reason === "unconfirmed"
                        ? sendAgain(waitingApp, this.ports.now())
                        : resumeWithAnswers(waitingApp, this.ports.now())
                );
                if (
                    app.verdict === "stretch" &&
                    stretchPolicy(
                        this.ports.memory(),
                        this.ports.standing()
                    ) !== "yes"
                ) {
                    this.save(handOff(app, STRETCH_HANDOFF, this.ports.now()));
                    continue;
                }
                try {
                    const result = await this.submit(
                        app,
                        data,
                        drafts[app.id],
                        "",
                        signal
                    );
                    app = this.save(
                        "sent" in result
                            ? confirmSent(
                                  app,
                                  {confirmed: true},
                                  this.ports.now()
                              )
                            : handOff(app, result.handoff, this.ports.now())
                    );
                } catch (error) {
                    if (signal.aborted) throw new Stopped();
                    this.save(
                        fail(
                            app,
                            error instanceof Error
                                ? error.message
                                : String(error),
                            this.ports.now()
                        )
                    );
                }
            }
            this.phase("done", this.summary());
        } catch (error) {
            if (error instanceof Stopped || signal.aborted) {
                this.phase("stopped", "Stopped. Nothing else will be sent.");
                return;
            }
            this.phase(
                "failed",
                error instanceof Error ? error.message : String(error)
            );
        }
    }

    private async findLeads(
        plan: SearchPlan,
        signal: AbortSignal
    ): Promise<Lead[]> {
        const {boards} = await this.ports.discover(plan, signal);
        const lists = await Promise.allSettled(
            boards
                .slice(0, this.settings.maxBoards)
                .map((ref) => this.ports.boards.list(ref, signal))
        );
        this.check(signal);
        const all = lists.flatMap((result) =>
            result.status === "fulfilled" ? result.value : []
        );
        const fresh = dedupeLeads(
            all,
            new Set(this.applications.map((app) => app.id))
        );
        const standing = this.ports.standing();
        const home = standing.workCountries[0] ?? null;
        // What employers answered so far moves similar postings up or down.
        const lessons = learn(this.applications, this.ports.now());
        // A published range above the asked pay lifts a posting a little.
        const floor = payFloorOf(standing.salary);
        return rankLeads(
            plan,
            fresh,
            this.settings.maxLeads,
            this.ports.now(),
            (lead) => reachOf(lead.location, standing, home),
            (lead) => boostFor(lessons, lead) + payNudge(floor, lead.text),
            (lead) => isOneLevelUp(plan, lead.title)
        ).map((item) => item.lead);
    }

    private async process(
        lead: Lead,
        data: UserResumeData,
        signal: AbortSignal
    ) {
        this.thisRun.add(lead.id);
        let app = this.save(queueApplication(lead, this.ports.now()));
        try {
            // The posting opens on screen while its text is judged.
            const opened = this.ports.page
                .open(lead.postingUrl, signal)
                .catch(() => undefined);
            const withText = await this.ports.boards.withText(lead, signal);
            app = this.save(startReading(app, this.ports.now()));

            const guarded = guardPosting(withText.text);
            for (const gate of [
                eligibilityGate(guarded.text, data.profile.location),
                languageGate(guarded.text, data.resumeText),
            ]) {
                if (!gate.pass) {
                    this.save(
                        failGate(app, gate.gate, gate.quote, this.ports.now())
                    );
                    await opened;
                    await this.markEvidence([gate.quote]);
                    return;
                }
            }

            const analysis = await this.ports.triage(
                {
                    url: lead.postingUrl,
                    jobText: guarded.text,
                    profile: data.profile,
                },
                signal
            );
            app = this.save(
                recordJudgement(
                    app,
                    analysis,
                    guarded.instructionLines,
                    this.ports.now(),
                    this.ports.standing().stretchFrom ?? undefined
                )
            );
            await opened;
            await this.markEvidence(
                (app.evidence ?? [])
                    .map((claim) => claim.quote)
                    .filter((quote): quote is string => Boolean(quote))
            );
            if (app.status !== "drafting") return;

            if (
                remainingBudget(
                    this.applications,
                    this.settings.weeklyBudget,
                    this.ports.now()
                ) <= 0
            ) {
                this.save(
                    handOff(app, {
                        reason: "budget",
                        detail: "This week's applications are spent. It's ready for next week.",
                    })
                );
                return;
            }

            const drafts = await this.draft(
                analysis,
                lead,
                data,
                guarded.text,
                signal
            );
            this.emit({type: "drafts", id: app.id, drafts});
            app = this.save(
                recordLetter(app, drafts.letterBy, this.ports.now())
            );

            if (!this.settings.canSubmit) {
                this.save(
                    handOff(app, {
                        reason: "platform",
                        detail: "Your letter and resume are ready. A browser can't send another site's form, so open it on your phone or send it yourself.",
                    })
                );
                return;
            }

            // A good fit with gaps goes out only if the person said so, once.
            if (app.verdict === "stretch") {
                const policy = stretchPolicy(
                    this.ports.memory(),
                    this.ports.standing()
                );
                if (policy === "no") {
                    this.save(handOff(app, STRETCH_HANDOFF, this.ports.now()));
                    return;
                }
                if (policy === "unknown") {
                    const question = stretchQuestion();
                    this.emit({
                        type: "questions",
                        id: app.id,
                        questions: [question],
                    });
                    this.save(
                        handOff(
                            app,
                            {
                                reason: "questions",
                                detail: "Waiting for one answer you give once: whether to send good fits with some gaps.",
                                waitingFor: [question.key],
                            },
                            this.ports.now()
                        )
                    );
                    return;
                }
            }

            app = this.save(
                startSubmitting(app, drafts.letterBy, this.ports.now())
            );
            const result = await this.submit(
                app,
                data,
                drafts,
                guarded.text,
                signal
            );
            this.save(
                "sent" in result
                    ? confirmSent(app, {confirmed: true}, this.ports.now())
                    : handOff(app, result.handoff, this.ports.now())
            );
        } catch (error) {
            if (signal.aborted) throw new Stopped();
            const current =
                this.applications.find((item) => item.id === app.id) ?? app;
            this.save(
                fail(
                    current,
                    error instanceof Error ? error.message : String(error),
                    this.ports.now()
                )
            );
        }
    }

    private async draft(
        analysis: JobAnalysis,
        lead: Lead,
        data: UserResumeData,
        posting: string,
        signal: AbortSignal
    ): Promise<Drafts> {
        const [letter, resume] = await Promise.all([
            this.ports
                .coverLetter({data, analysis, posting}, signal)
                .catch(() => null),
            this.ports.tailorResume(analysis, lead.postingUrl, data),
        ]);
        this.check(signal);
        const coverLetter: CoverLetterDraft = {
            fullName: data.profile.fullName,
            roleTitle: lead.title,
            company: lead.company,
            hiringManager: "Hiring Manager",
            intro:
                letter?.letter.intro ??
                `I'm applying for the ${lead.title} role at ${lead.company}.`,
            bodyParagraphs: [
                ...(letter?.letter.bodyParagraphs ??
                    [data.profile.professionalSummary].filter(Boolean)),
            ],
            closing:
                letter?.letter.closing ??
                "I'd welcome a conversation about the role.",
        };
        return {resume, coverLetter, letterBy: letter?.source};
    }

    private async submit(
        app: Application,
        data: UserResumeData,
        drafts: Drafts,
        postingText: string,
        signal: AbortSignal
    ): Promise<{sent: true} | {handoff: Handoff}> {
        this.thisRun.add(app.id);
        await this.ports.page.open(app.posting.applyUrl, signal);
        const scan = await this.scan(app.posting, signal);
        if (!scan)
            return {
                handoff: {
                    reason: "no-form",
                    detail: "No application form on this page.",
                },
            };

        const blocked = decideBeforeFill(scan);
        if (blocked && !blocked.submit) return {handoff: blocked.handoff};

        const first = await this.answerFields(
            scan.fields,
            app,
            data,
            drafts,
            postingText,
            signal
        );
        if (first.open.length > 0) return this.ask(app, first.open);
        let steps = first.steps;
        let fields: readonly FormField[] = scan.fields;
        let outcome = await this.fill(steps, drafts);
        this.check(signal);

        // An answer can reveal a question ("If yes, which visa?"): read the
        // form again and answer what appeared, until nothing new does.
        for (let round = 0; round < FOLLOW_UP_ROUNDS; round++) {
            const again = await this.rescan(fields, signal);
            const known = new Set(fields.map((field) => field.id));
            const fresh = (again?.fields ?? []).filter(
                (field) => !known.has(field.id)
            );
            if (fresh.length === 0) break;
            fields = [...fields, ...fresh];
            const more = await this.answerFields(
                fresh,
                app,
                data,
                drafts,
                postingText,
                signal
            );
            if (more.open.length > 0) return this.ask(app, more.open);
            if (more.steps.length === 0) break;
            outcome = mergeOutcomes(
                outcome,
                await this.fill(more.steps, drafts)
            );
            steps = [...steps, ...more.steps];
            this.check(signal);
        }

        const decision = decideSubmit(
            this.settings.mode,
            {steps, unanswered: []},
            outcome,
            fields
        );
        if (!decision.submit) {
            // A field that wouldn't take Aroo's answer (a school missing
            // from the list): ask the person once; their answer is reused.
            const refused = fields.filter(
                (field) =>
                    field.required &&
                    outcome.failed.includes(field.id) &&
                    isAskable(field)
            );
            if (decision.handoff.reason === "questions" && refused.length > 0) {
                return {
                    handoff: {
                        ...decision.handoff,
                        waitingFor: this.ask(app, refused).handoff.waitingFor,
                    },
                };
            }
            return {handoff: decision.handoff};
        }

        const submittedAt = this.ports.now();
        // A page that moves on at once may never answer: not a failure, the
        // checks below read what it shows.
        await this.ports.page.run(buildSubmitScript).catch(() => null);
        let codeEntered = false;
        let repaired = false;
        let lastAlerts: string[] = [];
        let lastText = "";
        let pageText = "";
        let formShown = true;
        for (let attempt = 0; attempt < SUBMIT_CONFIRM_ATTEMPTS; attempt++) {
            await this.ports.sleep(1500, signal);
            const state = await this.ports.page
                .run<{
                    url: string;
                    text: string;
                    challenge: boolean;
                    codeRequested?: boolean;
                    formErrors?: number;
                    alerts?: string[];
                    formShown?: boolean;
                }>(buildStateScript)
                .catch(() => null);
            if (!state) continue;
            // Its end: where a form's own message shows, not the description.
            lastText = state.text.slice(-240);
            pageText = state.text;
            formShown = state.formShown ?? true;
            if (isConfirmationPage(state.url, state.text)) return {sent: true};
            // The system emailed (or texted) a security code and waits for it.
            if (state.codeRequested && !codeEntered) {
                this.emit({
                    type: "code-needed",
                    id: app.id,
                    company: app.posting.company,
                });
                const code = await this.ports.codes({
                    since: submittedAt,
                    hints: [
                        app.posting.company,
                        app.posting.board,
                        "greenhouse",
                        "ashby",
                        "lever",
                    ],
                    signal,
                });
                this.emit({type: "code-done", id: app.id});
                if (!code) {
                    return {
                        handoff: {
                            reason: "code",
                            detail: `${app.posting.company} sent a security code to finish the application. Allow Aroo to read notifications, or paste the code, then send it again.`,
                        },
                    };
                }
                await this.ports.page
                    .run((id) => buildEnterCodeScript(id, code))
                    .catch(() => null);
                codeEntered = true;
                attempt = 0;
                continue;
            }
            // The form is still there and points at a field it refused: it
            // was not sent. Answer those fields again and send once more.
            if ((state.formErrors ?? 0) > 0 && attempt >= 1) {
                lastAlerts = state.alerts ?? [];
                if (!repaired) {
                    repaired = true;
                    const fixed = await this.repair(
                        app,
                        fields,
                        data,
                        drafts,
                        postingText,
                        signal
                    );
                    if (fixed && "handoff" in fixed) return fixed;
                    if (fixed) {
                        await this.ports.page
                            .run(buildSubmitScript)
                            .catch(() => null);
                        attempt = -1;
                        continue;
                    }
                }
                return {
                    handoff: {
                        reason: "questions",
                        detail: `The employer's form didn't accept an answer${lastAlerts.length ? `: "${lastAlerts.join('", "')}"` : ""}. Tap to open it filled in.`,
                    },
                };
            }
            lastAlerts = state.alerts ?? lastAlerts;
            if (state.challenge) {
                return {
                    handoff: {
                        reason: "captcha",
                        detail: "The employer asked to prove you're human after the form was filled. Finish it there.",
                    },
                };
            }
        }
        // The site refused the automatic send (its anti-bot check): not sent,
        // and not retried automatically. One tap opens the filled form.
        if (
            lastAlerts.some((alert) =>
                /error processing your application|please try again|something went wrong|unable to submit/i.test(
                    alert
                )
            )
        ) {
            return {
                handoff: {
                    reason: "finish",
                    detail: "The site didn't accept an automatic send. Tap to open it filled in, then press Submit.",
                },
            };
        }
        // The page said a field is missing: it was not sent, so it can be
        // fixed and sent again without any risk of a duplicate.
        if (
            lastAlerts.some((alert) =>
                /required|missing|invalid|needs corrections|can't be blank/i.test(
                    alert
                )
            )
        ) {
            return {
                handoff: {
                    reason: "questions",
                    detail: `Not sent; the form said: "${lastAlerts.join('", "')}".`,
                },
            };
        }
        // No fixed phrase matched: the employer may say it in other words or
        // another language. A quote from the page, checked to be on it.
        if (this.ports.receipt && !formShown && pageText) {
            const quote = await this.ports
                .receipt(pageText, signal)
                .catch(() => null);
            this.check(signal);
            if (quote) return {sent: true};
        }
        return {
            handoff: {
                reason: "unconfirmed",
                detail: lastAlerts.length
                    ? `Send was pressed; the page said: "${lastAlerts.join('", "')}". Check your email before sending again.`
                    : `Send was pressed, but the page never confirmed it${lastText ? ` (it showed: "${lastText.slice(0, 160)}…")` : ""}. Check your email before sending again.`,
            },
        };
    }

    /**
     * Everything the run can answer for these fields, most trusted first:
     * the resume by rule, the person's setup answers, their saved answers,
     * then the models. What's left would mean inventing a fact about them.
     */
    private async answerFields(
        fields: readonly FormField[],
        app: Application,
        data: UserResumeData,
        drafts: Drafts,
        postingText: string,
        signal: AbortSignal
    ): Promise<{steps: FillStep[]; open: FormField[]}> {
        const letter = coverLetterAsText(drafts.coverLetter);
        const facts = applicantFacts(data.profile, data.resumeText, letter);
        const plan = planFill(fields, facts);
        const memory = this.ports.memory();
        const standing = this.ports.standing();
        const place = app.posting.location;
        const settled = answerFromStanding(
            [...plan.unanswered, ...(plan.optional ?? [])],
            standing,
            {
                postingLocation: place,
                postingText,
                fullName: data.profile.fullName,
            }
        );
        const remembered = answerFromMemory(settled.unresolved, memory, {
            company: app.posting.company,
            resumeText: data.resumeText,
            place,
        });
        // Optional fields nothing settles stay empty: never a question.
        const stillRequired = remembered.unresolved.filter(
            (field) => field.required
        );
        const models =
            stillRequired.length > 0
                ? await this.ports.answer(
                      stillRequired,
                      {
                          memory,
                          profile: data.profile,
                          resumeText: data.resumeText,
                          company: app.posting.company,
                          title: app.posting.title,
                          posting: postingText,
                          coverLetter: letter,
                          facts: standingFacts(standing, facts.location),
                          place,
                      },
                      signal
                  )
                : {steps: [], open: [], sources: [], learned: []};
        this.check(signal);
        if (models.learned.length > 0) {
            this.emit({type: "learned", answers: models.learned});
        }
        // Scores the resume doesn't have: "Not applicable", when allowed.
        const open: FormField[] = [];
        const fallback: FillStep[] = [];
        for (const field of models.open) {
            const step = notApplicableStep(field, standing);
            if (step) fallback.push(step);
            else open.push(field);
        }
        return {
            steps: [
                ...plan.steps,
                ...settled.steps,
                ...remembered.steps,
                ...models.steps,
                ...fallback,
            ],
            open,
        };
    }

    /** Asks the person, once, what only they can answer. */
    private ask(
        app: Application,
        fields: readonly FormField[]
    ): {handoff: Handoff} {
        const questions = fields.map((field) =>
            toPending(field, app.posting.location)
        );
        this.emit({type: "questions", id: app.id, questions});
        return {
            handoff: {
                reason: "questions",
                detail: `Waiting for ${questions.length === 1 ? "one answer" : `${questions.length} answers`} you give once: ${questions
                    .slice(0, 2)
                    .map((question) => `"${question.question}"`)
                    .join(", ")}${questions.length > 2 ? "…" : ""}`,
                waitingFor: questions.map((question) => question.key),
            },
        };
    }

    /** Reads the form once more, without reopening lists it already read. */
    private async rescan(
        known: readonly FormField[],
        signal: AbortSignal
    ): Promise<FormScan | null> {
        await this.ports.sleep(600, signal);
        const ids = known.map((field) => field.id);
        const reply = await this.ports.page
            .run<{scan: FormScan}>((id) => buildScanScript(id, ids))
            .catch(() => null);
        return reply?.scan ?? null;
    }

    /**
     * After a refused send: the required fields the form now marks wrong or
     * empty, answered and filled again. Null when there is nothing to fix.
     */
    private async repair(
        app: Application,
        fields: readonly FormField[],
        data: UserResumeData,
        drafts: Drafts,
        postingText: string,
        signal: AbortSignal
    ): Promise<{fixed: true} | {handoff: Handoff} | null> {
        const again = await this.rescan(fields, signal);
        if (!again) return null;
        const byId = new Map(fields.map((field) => [field.id, field]));
        const wrong = again.fields
            .filter(
                (field) =>
                    field.required &&
                    (field.invalid ||
                        (field.answered === false && field.kind !== "file"))
            )
            // The first read has the options; the second skipped them.
            .map((field) => byId.get(field.id) ?? field);
        if (wrong.length === 0) return null;
        const answers = await this.answerFields(
            wrong,
            app,
            data,
            drafts,
            postingText,
            signal
        );
        if (answers.open.length > 0) return this.ask(app, answers.open);
        if (answers.steps.length === 0) return null;
        await this.fill(answers.steps, drafts);
        this.check(signal);
        return {fixed: true};
    }

    /**
     * Scans the page, waiting for script-built forms and opening a hidden
     * one. A page that isn't this posting (a slow load still showing the
     * previous one) is never scanned for filling.
     */
    private async scan(
        posting: PostingRef,
        signal: AbortSignal
    ): Promise<FormScan | null> {
        let revealed = false;
        for (let attempt = 0; attempt < 5; attempt++) {
            await this.ports.sleep(attempt === 0 ? 1200 : 1500, signal);
            const reply = await this.ports.page
                .run<{scan: FormScan; url?: string; pageTitle?: string}>(
                    buildScanScript
                )
                .catch(() => null);
            if (!reply) continue;
            const onPosting = pageMatchesPosting(
                {url: reply.url ?? "", title: reply.pageTitle ?? ""},
                posting
            );
            if (!onPosting) continue;
            const scan = reply.scan;
            if (scan && (scan.hasForm || scan.loginWall)) return scan;
            if (!revealed) {
                revealed = true;
                await this.ports.page
                    .run(buildRevealFormScript)
                    .catch(() => null);
            }
        }
        return null;
    }

    private async fill(
        steps: readonly FillStep[],
        drafts: Drafts
    ): Promise<FillOutcome> {
        const kinds = steps.flatMap((step) =>
            "file" in step ? [step.file] : []
        );
        const files =
            kinds.length > 0 ? await this.ports.attachments(drafts, kinds) : {};
        const reply = await this.ports.page.run<{outcome: FillOutcome}>(
            (id) => buildFillScript(id, steps, files),
            fillTimeout(steps)
        );
        return reply.outcome;
    }

    private async markEvidence(quotes: readonly string[]) {
        if (quotes.length > 0) {
            await this.ports.page
                .run((id) => buildHighlightScript(id, quotes))
                .catch(() => null);
        }
        await this.ports.sleep(this.settings.dwellMs).catch(() => undefined);
    }

    private save(application: Application): Application {
        const index = this.applications.findIndex(
            (item) => item.id === application.id
        );
        if (index >= 0) this.applications[index] = application;
        else this.applications.push(application);
        this.emit({type: "application", application});
        return application;
    }

    private phase(phase: RunPhase, detail: string, progress?: RunProgress) {
        this.emit({type: "phase", phase, detail, progress});
    }

    private summary(): string {
        const count = (status: Application["status"]) =>
            this.applications.filter(
                (app) => this.thisRun.has(app.id) && app.status === status
            ).length;
        return `Sent ${count("sent")} · ${count("needs-you")} need you · ${count("passed")} passed over`;
    }

    private check(signal: AbortSignal) {
        if (signal.aborted) throw new Stopped();
    }
}
