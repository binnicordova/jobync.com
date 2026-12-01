import type {InferenceSource} from "@/ai";
import type {EvidencedClaim} from "@/career/domain/evidence";
import type {JobAnalysis, JobVerdict} from "@/models/job";
import type {EmployerReply} from "./employerReply";
import type {Board, Lead} from "./lead";

/**
 * One posting's path through the autopilot. The status only moves forward,
 * and only through the functions below, so the UI and the store can never put
 * an application in a state the rules don't allow.
 */
export type ApplicationStatus =
    /** Found and waiting for its turn. */
    | "queued"
    /** Open in the browser, being judged. */
    | "reading"
    /** Judged not worth an application; kept so it isn't judged again. */
    | "passed"
    /** Writing the letter and tailoring the resume. */
    | "drafting"
    /** Filling and sending the form. */
    | "submitting"
    /** The employer's page confirmed the application. */
    | "sent"
    /** Stopped at something only the person can do (see HandoffReason). */
    | "needs-you"
    | "failed";

export type HandoffReason =
    /** The posting requires a citizenship, clearance or language the resume doesn't show. */
    | "eligibility"
    /** A human-verification challenge; the autopilot never solves these. */
    | "captcha"
    /** The form needs an account or a sign-in. */
    | "login"
    /** Required questions the resume doesn't answer (visa, salary, ...). */
    | "questions"
    /** No application form was found on the page. */
    | "no-form"
    /** A real fit with gaps: worth a person's judgement before sending. */
    | "stretch"
    /** This week's application budget is spent. */
    | "budget"
    /** A browser can't submit another site's form from inside this app. */
    | "platform"
    /** The form was sent but the page never confirmed it. */
    | "unconfirmed"
    /**
     * The person opens the filled form and presses Submit themselves: the
     * site turned away the automatic send ("There was an error processing
     * your application", its anti-bot check, which Aroo never tries to get
     * around), or a typed field wouldn't take what the resume says.
     */
    | "finish"
    /** The application system sent a security code that didn't arrive in time. */
    | "code"
    /** Rehearsal mode: everything filled, the final click left to the person. */
    | "rehearsal";

export type Handoff = {
    readonly reason: HandoffReason;
    readonly detail: string;
    /** For "questions": the answers it waits for (see questionKey). */
    readonly waitingFor?: readonly string[];
};

/** What the application keeps of the posting (not the full text). */
export type PostingRef = {
    readonly board: Board;
    readonly company: string;
    readonly title: string;
    readonly location: string;
    readonly postingUrl: string;
    readonly applyUrl: string;
};

export type Application = {
    readonly id: string;
    readonly posting: PostingRef;
    readonly status: ApplicationStatus;
    readonly verdict?: JobVerdict;
    readonly matchPercentage?: number;
    readonly summary?: string;
    /** Gaps and dealbreakers, each with the posting's verified words. */
    readonly evidence?: readonly EvidencedClaim[];
    readonly judgedBy?: InferenceSource;
    readonly letterBy?: InferenceSource;
    /** Lines the posting guard removed because they addressed the model. */
    readonly suspiciousLines?: number;
    readonly handoff?: Handoff;
    readonly error?: string;
    readonly sentAt?: number;
    /**
     * What the employer answered after the application went out, read on
     * the phone from the reply's notification. Only the verdict is kept.
     */
    readonly reply?: EmployerReply;
    readonly updatedAt: number;
};

export class ApplicationRuleError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "ApplicationRuleError";
    }
}

const ALLOWED: Record<ApplicationStatus, readonly ApplicationStatus[]> = {
    queued: ["reading", "failed"],
    reading: ["passed", "drafting", "needs-you", "failed"],
    drafting: ["submitting", "needs-you", "failed"],
    submitting: ["sent", "needs-you", "failed"],
    passed: [],
    sent: [],
    // Only an application waiting for answers moves on, once they're given.
    "needs-you": ["submitting"],
    failed: ["queued"],
};

const move = (
    application: Application,
    to: ApplicationStatus,
    changes: Partial<Application>,
    now: number
): Application => {
    if (!ALLOWED[application.status].includes(to)) {
        throw new ApplicationRuleError(
            `An application can't go from ${application.status} to ${to}`
        );
    }
    return {...application, ...changes, status: to, updatedAt: now};
};

export const queueApplication = (
    lead: Lead,
    now = Date.now()
): Application => ({
    id: lead.id,
    posting: {
        board: lead.board,
        company: lead.company,
        title: lead.title,
        location: lead.location,
        postingUrl: lead.postingUrl,
        applyUrl: lead.applyUrl,
    },
    status: "queued",
    updatedAt: now,
});

export const startReading = (application: Application, now = Date.now()) =>
    move(application, "reading", {}, now);

/** A hard gate failed: say why, with the posting's own words. */
export const failGate = (
    application: Application,
    gate: "eligibility" | "language",
    quote: string,
    now = Date.now()
) =>
    // Not sent, and nothing waits on the person: the posting asks for a
    // status or language they don't have. The quote stays visible.
    move(
        application,
        "passed",
        {
            handoff: {reason: "eligibility", detail: `Not sent: ${quote}`},
            evidence: [
                {
                    text:
                        gate === "language"
                            ? "Asks for a language your resume doesn't list"
                            : "Asks for a work status your resume doesn't show",
                    quote,
                },
            ],
        },
        now
    );

/**
 * Below this match score an "apply" verdict is treated as a stretch: worth a
 * person's look, not an automatic send (ai-job-search's "Good Fit" band).
 */
export const AUTO_SEND_MIN_SCORE = 60;

/**
 * A "stretch" at or above this score is drafted like a good fit; whether it
 * is sent is the person's standing choice, asked once (STRETCH_QUESTION).
 */
export const STRETCH_DRAFT_MIN_SCORE = 70;

export const STRETCH_QUESTION =
    "Also send applications to good fits with some gaps (70% match or more)?";

/**
 * The verdict decides the next step: "apply" goes on to drafting, "stretch"
 * waits for the person, "skip" is passed over. A "skip" always carries a
 * verified dealbreaker (see reconcileVerdict), so nothing is passed over on a
 * model's whim.
 */
export const recordJudgement = (
    application: Application,
    analysis: JobAnalysis,
    suspiciousLines: number,
    now = Date.now(),
    stretchFrom = STRETCH_DRAFT_MIN_SCORE
): Application => {
    const judged: Partial<Application> = {
        verdict: analysis.verdict,
        matchPercentage: analysis.matchPercentage,
        summary: analysis.summary,
        evidence: [...analysis.dealbreakers, ...analysis.missingSkills],
        judgedBy: analysis.inferenceSource,
        suspiciousLines,
    };
    const verdict =
        analysis.verdict === "apply" &&
        analysis.matchPercentage < AUTO_SEND_MIN_SCORE
            ? "stretch"
            : analysis.verdict;
    switch (verdict) {
        case "apply":
            return move(application, "drafting", judged, now);
        case "stretch":
            if (analysis.matchPercentage >= stretchFrom) {
                return move(
                    application,
                    "drafting",
                    {...judged, verdict: "stretch"},
                    now
                );
            }
            // Below the send threshold: not sent, and nothing waits on the
            // person. It stays in the list, marked, in case they want it.
            return move(
                application,
                "passed",
                {
                    ...judged,
                    handoff: {
                        reason: "stretch",
                        detail: `Not sent: a ${analysis.matchPercentage}% fit, below your threshold.`,
                    },
                },
                now
            );
        case "skip":
            return move(application, "passed", judged, now);
    }
};

/** Records where the letter was written, before anything is sent. */
export const recordLetter = (
    application: Application,
    letterBy: InferenceSource | undefined,
    now = Date.now()
): Application => {
    if (application.status !== "drafting") {
        throw new ApplicationRuleError(
            "Only an application being drafted gets a letter"
        );
    }
    return {...application, letterBy, updatedAt: now};
};

export const startSubmitting = (
    application: Application,
    letterBy: InferenceSource | undefined,
    now = Date.now()
) => move(application, "submitting", {letterBy}, now);

/** Only the employer's own confirmation makes an application "sent". */
export const confirmSent = (
    application: Application,
    confirmation: {readonly confirmed: boolean},
    now = Date.now()
): Application => {
    if (!confirmation.confirmed) {
        throw new ApplicationRuleError(
            "An application is sent only when the employer's page confirms it"
        );
    }
    return move(application, "sent", {sentAt: now}, now);
};

export const handOff = (
    application: Application,
    handoff: Handoff,
    now = Date.now()
) => move(application, "needs-you", {handoff}, now);

export const fail = (
    application: Application,
    error: string,
    now = Date.now()
) => move(application, "failed", {error}, now);

/** A failed application can be tried again on the next run. */
export const retry = (application: Application, now = Date.now()) =>
    move(application, "queued", {error: undefined}, now);

/** Handoffs that can be sent again: answers given, or a fresh code to read. */
// "unconfirmed" is not here: the form may have gone through, and sending
// again could make a duplicate. The person checks their email instead.
export const RESUMABLE: ReadonlySet<string> = new Set(["questions", "code"]);

/** True when every answer the application waited for is now known. */
export const answersArrived = (
    application: Application,
    known: (key: string) => boolean
): boolean =>
    application.status === "needs-you" &&
    application.handoff?.reason === "questions" &&
    (application.handoff.waitingFor ?? []).length > 0 &&
    (application.handoff.waitingFor ?? []).every(known);

/** The person answered: the application goes back to sending. */
export const resumeWithAnswers = (
    application: Application,
    now = Date.now()
) => {
    if (
        application.status !== "needs-you" ||
        !RESUMABLE.has(application.handoff?.reason ?? "")
    ) {
        throw new ApplicationRuleError(
            "Only an application waiting for answers can resume"
        );
    }
    return move(application, "submitting", {handoff: undefined}, now);
};

/**
 * The person found no confirmation email: send the unconfirmed application
 * again. Only on their word, never on the autopilot's own, since it may
 * have gone through.
 */
export const sendAgain = (application: Application, now = Date.now()) => {
    if (
        application.status !== "needs-you" ||
        application.handoff?.reason !== "unconfirmed"
    ) {
        throw new ApplicationRuleError(
            "Only an unconfirmed application can be sent again"
        );
    }
    return move(application, "submitting", {handoff: undefined}, now);
};

/**
 * The employer answered. Only a sent application can get an answer, the
 * status stays Sent, and an offer is never replaced by a later message.
 */
export const recordReply = (
    application: Application,
    reply: EmployerReply,
    now = Date.now()
): Application => {
    if (application.status !== "sent") {
        throw new ApplicationRuleError(
            "Only a sent application can have an employer's reply"
        );
    }
    const current = application.reply;
    if (current && (current.kind === "offer" || current.at >= reply.at)) {
        return application;
    }
    return {...application, reply, updatedAt: now};
};

export const isFinished = (application: Application) =>
    ALLOWED[application.status].length === 0 ||
    (application.status === "needs-you" &&
        !RESUMABLE.has(application.handoff?.reason ?? ""));
