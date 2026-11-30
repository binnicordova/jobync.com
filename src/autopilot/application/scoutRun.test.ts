import type {JobAnalysis, ResumeDraft} from "@/models/job";
import type {UserResumeData} from "@/models/user";
import {type AnswerMemory, remember} from "../domain/answerMemory";
import {type Application, STRETCH_QUESTION} from "../domain/application";
import type {FormField} from "../domain/formFill";
import type {Lead} from "../domain/lead";
import {EMPTY_STANDING, type StandingAnswers} from "../domain/standingAnswers";
import type {FormScan} from "../domain/submissionPolicy";
import type {PageDriver} from "../infrastructure/pageDriver";
import {type Milestone, milestonesOf} from "./milestones";
import {
    DEFAULT_SETTINGS,
    type Drafts,
    type ScoutEvent,
    type ScoutPorts,
    ScoutRun,
} from "./scoutRun";

const data: UserResumeData = {
    resumeText: "Ana Quispe. React Native, TypeScript. linkedin.com/in/ana",
    profile: {
        fullName: "Ana Quispe",
        email: "ana@example.com",
        phone: "+51 999",
        location: "Lima, Peru",
        professionalSummary: "Mobile engineer",
        coreSkills: ["React Native", "TypeScript"],
        experienceHighlights: [],
        education: "",
    },
    updatedAt: 0,
};

const lead = (id: string, title = "React Native Engineer"): Lead => ({
    id,
    board: "lever",
    company: "Acme",
    title,
    location: "Remote",
    postingUrl: `https://jobs.lever.co/acme/1000${id}`,
    applyUrl: `https://jobs.lever.co/acme/1000${id}/apply`,
    text: "We build with React Native and TypeScript.",
    postedAt: Date.parse("2026-11-25"),
});

const analysis = (verdict: JobAnalysis["verdict"] = "apply"): JobAnalysis => ({
    company: "Acme",
    title: "React Native Engineer",
    location: "Remote",
    verdict,
    matchPercentage: 82,
    summary: "",
    atsScore: "High Match",
    keySkills: [],
    matchingSkills: [],
    missingSkills: [],
    dealbreakers: [],
    nextStep: "",
    improvementSuggestions: [],
    inferenceSource: "on-device",
});

const SIMPLE_FORM: FormField[] = [
    {
        id: "f0",
        kind: "file",
        label: "Resume/CV",
        name: "resume",
        required: true,
    },
    {id: "f1", kind: "text", label: "Full name", name: "name", required: true},
    {id: "f2", kind: "email", label: "Email", name: "email", required: true},
];

/** A page that answers each script the way a real one would. `showing`
 * overrides the address the page reports (a stale or redirected page). */
const fakePage = (fields: FormField[], confirm = true, showing?: string) => {
    const opened: string[] = [];
    const scripts: string[] = [];
    const page: PageDriver = {
        open: async (url) => {
            opened.push(url);
        },
        run: async <T>(build: (id: number) => string): Promise<T> => {
            const script = build(1);
            const type = script.match(/type: '(AP_[A-Z]+)'/)?.[1] ?? "";
            scripts.push(type);
            const scan: FormScan = {
                hasForm: true,
                fields,
                challenge: false,
                loginWall: false,
                hasSubmit: true,
            };
            const replies: Record<string, unknown> = {
                AP_SCAN: {
                    scan,
                    url: showing ?? opened.at(-1) ?? "",
                    pageTitle: "",
                },
                AP_FILL: {
                    outcome: {filled: fields.map((f) => f.id), failed: []},
                },
                AP_SUBMIT: {clicked: true},
                AP_STATE: confirm
                    ? {
                          url: "https://jobs.lever.co/acme/1/thanks",
                          text: "Thanks",
                          challenge: false,
                      }
                    : {
                          url: "https://jobs.lever.co/acme/10001/apply",
                          text: "Submit application",
                          challenge: false,
                      },
                AP_HIGHLIGHT: {marked: 1},
                AP_REVEAL: {clicked: false},
            };
            return replies[type] as T;
        },
    };
    return {page, opened, scripts};
};

/**
 * A page that follows a script call by call: what each scan shows and what
 * the page says after each look once the form is sent.
 */
const scriptedPage = (script: {
    scans: FormField[][];
    states: Record<string, unknown>[];
    submitHangs?: boolean;
}) => {
    const scripts: string[] = [];
    const fills: string[] = [];
    let scans = 0;
    let states = 0;
    const at = <T>(list: T[], index: number) =>
        list[Math.min(index, list.length - 1)];
    const page: PageDriver = {
        open: async () => undefined,
        run: async <T>(build: (id: number) => string): Promise<T> => {
            const text = build(1);
            const type = text.match(/type: '(AP_[A-Z]+)'/)?.[1] ?? "";
            scripts.push(type);
            switch (type) {
                case "AP_SCAN":
                    return {
                        scan: {
                            hasForm: true,
                            fields: at(script.scans, scans++),
                            challenge: false,
                            loginWall: false,
                            hasSubmit: true,
                        },
                        url: "https://jobs.lever.co/acme/10001/apply",
                        pageTitle: "",
                    } as T;
                case "AP_FILL": {
                    fills.push(text);
                    const ids = [...text.matchAll(/"id":"(\w+)"/g)].map(
                        (match) => match[1]
                    );
                    return {outcome: {filled: ids, failed: []}} as T;
                }
                case "AP_SUBMIT":
                    if (script.submitHangs) {
                        throw new Error("The page didn't answer");
                    }
                    return {clicked: true} as T;
                case "AP_STATE":
                    return at(script.states, states++) as T;
                default:
                    return {marked: 1, clicked: false} as T;
            }
        },
    };
    return {page, scripts, fills};
};

const THANKS = {
    url: "https://jobs.lever.co/acme/10001/thanks",
    text: "Thanks",
    challenge: false,
    formShown: false,
};

const resume: ResumeDraft = {
    fullName: "Ana Quispe",
    roleTitle: "",
    location: "",
    email: "",
    phone: "",
    linkedin: "",
    summary: "",
    skills: [],
    experience: [],
    projects: [],
    education: "",
};

const ports = (
    overrides: Partial<ScoutPorts> & {
        leads?: Lead[];
        verdict?: JobAnalysis["verdict"];
    } = {}
) => {
    const {leads = [lead("1")], verdict = "apply", ...rest} = overrides;
    return {
        plan: async () => ({
            plan: {
                roles: ["React Native Engineer"],
                skills: ["TypeScript"],
                locations: [],
                remoteOk: true,
            },
            source: "on-device" as const,
        }),
        discover: async () => ({
            boards: [{board: "lever" as const, token: "acme"}],
            fromSearch: 0,
        }),
        boards: {list: async () => leads, withText: async (item: Lead) => item},
        triage: async () => analysis(verdict),
        coverLetter: async () => ({
            letter: {
                intro: "Hi",
                bodyParagraphs: ["I build apps."],
                closing: "Thanks",
            },
            source: "on-device" as const,
        }),
        tailorResume: async () => resume,
        attachments: async () => ({
            resume: {name: "r.pdf", base64: "JVBERg=="},
        }),
        page: fakePage(SIMPLE_FORM).page,
        memory: () => ({}),
        standing: () => EMPTY_STANDING,
        codes: async () => null,
        // No local model by default: what memory can't settle is asked.
        answer: async (fields: readonly FormField[]) => ({
            steps: [],
            open: fields,
            sources: [],
            learned: [],
        }),
        sleep: async () => undefined,
        now: () => Date.parse("2026-11-29T12:00:00Z"),
        ...rest,
    } satisfies ScoutPorts;
};

const runWith = async (
    portOverrides: Parameters<typeof ports>[0] = {},
    settings = {},
    known: Application[] = [],
    signal = new AbortController().signal
) => {
    const events: ScoutEvent[] = [];
    await new ScoutRun(
        ports(portOverrides),
        {...DEFAULT_SETTINGS, dwellMs: 0, ...settings},
        (e) => events.push(e),
        known
    ).run(data, signal);
    const last = new Map<string, Application>();
    for (const event of events)
        if (event.type === "application")
            last.set(event.application.id, event.application);
    const phases = events.flatMap((event) =>
        event.type === "phase" ? [event.phase] : []
    );
    return {events, apps: [...last.values()], phases};
};

describe("ScoutRun", () => {
    it("sends a good fit with a simple form, and only after the page confirms it", async () => {
        const page = fakePage(SIMPLE_FORM);
        const {apps, phases} = await runWith({page: page.page});
        expect(apps[0].status).toBe("sent");
        expect(apps[0].letterBy).toBe("on-device");
        expect(page.opened).toEqual([
            "https://jobs.lever.co/acme/10001",
            "https://jobs.lever.co/acme/10001/apply",
        ]);
        expect(page.scripts).toEqual(
            expect.arrayContaining([
                "AP_SCAN",
                "AP_FILL",
                "AP_SUBMIT",
                "AP_STATE",
            ])
        );
        expect(phases.at(-1)).toBe("done");
    });

    it("never fills a page that isn't the posting it means to apply to", async () => {
        // A slow load still showing another company's form.
        const page = fakePage(
            SIMPLE_FORM,
            true,
            "https://jobs.lever.co/other/999/apply"
        );
        const {apps} = await runWith({page: page.page});
        expect(apps[0].handoff?.reason).toBe("no-form");
        expect(page.scripts).not.toContain("AP_FILL");
        expect(page.scripts).not.toContain("AP_SUBMIT");
    });

    it("hands over a form with questions the resume can't answer", async () => {
        const page = fakePage([
            ...SIMPLE_FORM,
            {
                id: "f3",
                kind: "select",
                label: "Do you require visa sponsorship?",
                name: "q",
                required: true,
            },
        ]);
        const {apps} = await runWith({page: page.page});
        expect(apps[0].status).toBe("needs-you");
        expect(apps[0].handoff?.reason).toBe("questions");
        expect(page.scripts).not.toContain("AP_SUBMIT");
    });

    it("asks a missing answer once, then sends every application waiting for it", async () => {
        const form: FormField[] = [
            ...SIMPLE_FORM,
            {
                id: "f3",
                kind: "select",
                label: "Will you now or in the future require visa sponsorship?",
                name: "q",
                required: true,
                options: ["Yes", "No"],
            },
        ];
        const page = fakePage(form);
        const events: ScoutEvent[] = [];
        let memory: AnswerMemory = {};
        const withMemory = ports({
            page: page.page,
            memory: () => memory,
            leads: [lead("1"), lead("2", "Senior React Native Engineer")],
        });
        await new ScoutRun(
            withMemory,
            {...DEFAULT_SETTINGS, dwellMs: 0},
            (e) => events.push(e),
            []
        ).run(data, new AbortController().signal);

        const asked = events.flatMap((e) =>
            e.type === "questions" ? e.questions : []
        );
        // Filed for the role's place: "no sponsorship" for a remote role
        // is never reused for one abroad.
        expect(new Set(asked.map((q) => q.key))).toEqual(
            new Set(["sponsorship@remote"])
        );
        const waiting = new Map<string, Application>();
        const drafts: Record<string, Drafts> = {};
        for (const e of events) {
            if (e.type === "application")
                waiting.set(e.application.id, e.application);
            if (e.type === "drafts") drafts[e.id] = e.drafts;
        }
        expect(
            [...waiting.values()].map((app) => app.handoff?.waitingFor)
        ).toEqual([["sponsorship@remote"], ["sponsorship@remote"]]);
        expect(page.scripts).not.toContain("AP_SUBMIT");

        // The person answers once, in the sheet, worded as the form asked it.
        memory = remember(
            memory,
            asked[0].question,
            "No",
            Date.now(),
            "person",
            asked[0].key
        );
        expect(memory["sponsorship@remote"]?.answer).toBe("No");

        const resumed: ScoutEvent[] = [];
        await new ScoutRun(
            withMemory,
            {...DEFAULT_SETTINGS, dwellMs: 0},
            (e) => resumed.push(e),
            [...waiting.values()]
        ).resumeWaiting(
            [...waiting.values()],
            data,
            drafts,
            new AbortController().signal
        );
        const final = new Map<string, Application>();
        for (const e of resumed)
            if (e.type === "application")
                final.set(e.application.id, e.application);
        expect([...final.values()].map((app) => app.status)).toEqual([
            "sent",
            "sent",
        ]);
        expect(
            page.scripts.filter((type) => type === "AP_SUBMIT")
        ).toHaveLength(2);
    });

    it("lets the device model settle a paraphrase from saved answers", async () => {
        const form: FormField[] = [
            ...SIMPLE_FORM,
            {
                id: "f3",
                kind: "text",
                label: "Desired annual pay (USD)",
                name: "q",
                required: true,
            },
        ];
        const answer = jest.fn(async (fields: readonly FormField[]) => ({
            steps: fields.map((field) => ({id: field.id, value: "95000"})),
            open: [],
            sources: ["on-device" as const],
            learned: [],
        }));
        const {apps} = await runWith({page: fakePage(form).page, answer});
        expect(answer).toHaveBeenCalledTimes(1);
        expect(apps[0].status).toBe("sent");
    });

    it("sends a real-world form with nothing asked, from setup answers", async () => {
        const standing: StandingAnswers = {
            ...EMPTY_STANDING,
            workCountries: ["us"],
            needsSponsorshipElsewhere: true,
            salary: "90,000 USD",
            notices: "accept",
            notApplicable: "pick",
        };
        const form: FormField[] = [
            ...SIMPLE_FORM,
            {
                id: "a",
                kind: "select",
                label: "Are you legally authorized to work in the United States?",
                name: "",
                required: true,
                options: [
                    "I am authorized to work in the United States for any employer",
                    "I require sponsorship to work in the United States",
                    "I am not authorized to work in the United States",
                ],
            },
            {
                id: "b",
                kind: "select",
                label: "Will you require sponsorship for employment visa status now or in the future?",
                name: "",
                required: true,
                options: ["Yes", "No"],
            },
            {
                id: "c",
                kind: "text",
                label: "What are your salary expectations?",
                name: "",
                required: true,
            },
            {
                id: "d",
                kind: "select",
                label: "How did you hear about this job?",
                name: "",
                required: true,
                options: ["LinkedIn", "Careers site", "Referral"],
            },
            {
                id: "e",
                kind: "select",
                label: "Gender",
                name: "",
                required: false,
                options: ["Male", "Female", "Decline to self-identify"],
            },
            {
                id: "f",
                kind: "checkbox",
                label: "Please confirm receipt of the Global Data Privacy Notice",
                name: "",
                required: true,
            },
            {
                id: "g",
                kind: "select",
                label: "GPA (Undergraduate)",
                name: "",
                required: true,
                options: ["Not applicable/Do not recall", "4.0 out of 4.0"],
            },
        ];
        const page = fakePage(form);
        const {apps, events} = await runWith({
            page: page.page,
            standing: () => standing,
            leads: [{...lead("1"), location: "Hawthorne, CA"}],
        });
        expect(events.filter((e) => e.type === "questions")).toEqual([]);
        expect(apps[0].status).toBe("sent");
    });

    it("never clicks send in rehearsal", async () => {
        const page = fakePage(SIMPLE_FORM);
        const {apps} = await runWith({page: page.page}, {mode: "rehearse"});
        expect(apps[0].handoff?.reason).toBe("rehearsal");
        expect(page.scripts).not.toContain("AP_SUBMIT");
    });

    it("stops at the drafts on the web", async () => {
        const page = fakePage(SIMPLE_FORM);
        const {apps} = await runWith({page: page.page}, {canSubmit: false});
        expect(apps[0].handoff?.reason).toBe("platform");
        expect(apps[0].letterBy).toBe("on-device");
        expect(page.scripts).not.toContain("AP_SCAN");
    });

    it("hands a refused automatic send to the person, never retries it", async () => {
        const page = fakePage(SIMPLE_FORM, false);
        const refused: PageDriver = {
            ...page.page,
            run: async <T>(build: (id: number) => string): Promise<T> => {
                const reply =
                    await page.page.run<Record<string, unknown>>(build);
                return (
                    build(1).includes("AP_STATE")
                        ? {
                              ...reply,
                              alerts: [
                                  "There was an error processing your application. Please try again.",
                              ],
                          }
                        : reply
                ) as T;
            },
        };
        const {apps} = await runWith({page: refused});
        expect(apps[0].status).toBe("needs-you");
        expect(apps[0].handoff?.reason).toBe("finish");
    });

    it("says so when the page never confirms", async () => {
        const {apps} = await runWith({page: fakePage(SIMPLE_FORM, false).page});
        expect(apps[0].handoff?.reason).toBe("unconfirmed");
    });

    it("passes over a skip", async () => {
        expect((await runWith({verdict: "skip"})).apps[0].status).toBe(
            "passed"
        );
    });

    it("asks once whether to send good fits with gaps, then follows the answer", async () => {
        const waiting = await runWith({verdict: "stretch"});
        expect(waiting.apps[0].handoff?.reason).toBe("questions");
        const asked = waiting.events.flatMap((e) =>
            e.type === "questions" ? e.questions : []
        );
        expect(asked.map((q) => q.question)).toEqual([STRETCH_QUESTION]);

        const yes = remember({}, STRETCH_QUESTION, "Yes", 1);
        expect(
            (await runWith({verdict: "stretch", memory: () => yes})).apps[0]
                .status
        ).toBe("sent");
        const no = remember({}, STRETCH_QUESTION, "No", 1);
        expect(
            (await runWith({verdict: "stretch", memory: () => no})).apps[0]
                .handoff?.reason
        ).toBe("stretch");
    });

    it("quotes a citizenship requirement instead of judging the posting", async () => {
        const triage = jest.fn(async () => analysis());
        const blocked = {
            ...lead("1"),
            text: "Candidates must be a US citizen to apply.",
        };
        const {apps} = await runWith({leads: [blocked], triage});
        expect(apps[0].status).toBe("passed");
        expect(apps[0].handoff).toEqual({
            reason: "eligibility",
            detail: "Not sent: Candidates must be a US citizen to apply",
        });
        expect(triage).not.toHaveBeenCalled();
    });

    it("stops sending when the weekly budget is spent", async () => {
        const template = (await runWith()).apps[0];
        const sent = Array.from({length: 15}, (_, index) => ({
            ...template,
            id: `old-${index}`,
            status: "sent" as const,
            sentAt: Date.parse("2026-11-28T12:00:00Z"),
        }));
        const {apps} = await runWith({}, {}, sent);
        expect(apps.find((app) => app.id === "1")?.handoff?.reason).toBe(
            "budget"
        );
    });

    it("skips postings it has already seen", async () => {
        const first = await runWith();
        const again = await runWith({}, {}, first.apps);
        expect(again.phases.at(-1)).toBe("done");
        expect(
            again.apps.filter((app) => app.status === "queued")
        ).toHaveLength(0);
    });

    it("stops when asked", async () => {
        const controller = new AbortController();
        const {phases} = await runWith(
            {
                plan: async () => {
                    controller.abort();
                    return {
                        plan: {
                            roles: ["x"],
                            skills: [],
                            locations: [],
                            remoteOk: true,
                        },
                        source: null,
                    };
                },
            },
            {},
            [],
            controller.signal
        );
        expect(phases.at(-1)).toBe("stopped");
    });
});

/** Folds a run's events into milestones the way the app's event handler does. */
const milestonesFrom = (events: readonly ScoutEvent[]) => {
    const known = new Map<string, Application>();
    const waitingKeys = new Set<string>();
    const out: Milestone[] = [];
    for (const event of events) {
        const previous =
            event.type === "application"
                ? known.get(event.application.id)
                : undefined;
        out.push(...milestonesOf(event, {previous, waitingKeys}));
        if (event.type === "application")
            known.set(event.application.id, event.application);
        if (event.type === "questions")
            for (const question of event.questions)
                waitingKeys.add(question.key);
    }
    return out.map((milestone) =>
        milestone.type === "judged"
            ? `judged:${milestone.fit}`
            : milestone.type === "handed-over"
              ? `handed-over:${milestone.situation}`
              : milestone.type
    );
};

describe("ScoutRun milestones", () => {
    it("judges a good fit once and calls it sent only on the confirmation", async () => {
        const {events} = await runWith();
        expect(milestonesFrom(events)).toEqual(["judged:match", "sent"]);
    });

    it("hands the filled application over on the web, never as sent", async () => {
        const {events} = await runWith({}, {canSubmit: false});
        expect(milestonesFrom(events)).toEqual([
            "judged:match",
            "handed-over:ready-elsewhere",
        ]);
    });

    it("passes over a skip without anything else", async () => {
        const {events} = await runWith({verdict: "skip"});
        expect(milestonesFrom(events)).toEqual(["judged:pass"]);
    });

    it("asks a new question once and hands the application over for it", async () => {
        const {events} = await runWith({verdict: "stretch"});
        expect(milestonesFrom(events)).toEqual([
            "judged:stretch",
            "asked",
            "handed-over:needs-answers",
        ]);
    });
});

describe("ScoutRun, sending without the person", () => {
    const VISA: FormField = {
        id: "f3",
        kind: "text",
        label: "Which visa do you hold?",
        name: "visa",
        required: true,
    };
    const modelAnswers = {
        answer: async (fields: readonly FormField[]) => ({
            steps: fields.map((field) => ({id: field.id, value: "None"})),
            open: [],
            sources: [],
            learned: [],
        }),
    };

    it("answers a question an earlier answer revealed, then sends", async () => {
        const page = scriptedPage({
            scans: [SIMPLE_FORM, [...SIMPLE_FORM, VISA]],
            states: [THANKS],
        });
        const {apps} = await runWith({page: page.page, ...modelAnswers});
        expect(apps[0].status).toBe("sent");
        expect(page.fills).toHaveLength(2);
        expect(page.fills[1]).toContain('"id":"f3"');
        expect(
            page.scripts.filter((type) => type === "AP_SUBMIT")
        ).toHaveLength(1);
    });

    it("asks the person only when no source settles the revealed question", async () => {
        const page = scriptedPage({
            scans: [SIMPLE_FORM, [...SIMPLE_FORM, VISA]],
            states: [THANKS],
        });
        const {apps, events} = await runWith({page: page.page});
        expect(apps[0].handoff?.reason).toBe("questions");
        expect(
            events.flatMap((e) => (e.type === "questions" ? e.questions : []))
        ).toEqual([
            expect.objectContaining({question: "Which visa do you hold?"}),
        ]);
        expect(page.scripts).not.toContain("AP_SUBMIT");
    });

    it("fixes a field the form refused after Send, and sends once more", async () => {
        const refused = SIMPLE_FORM.map((field) =>
            field.id === "f1"
                ? {...field, answered: false, invalid: true}
                : field
        );
        const error = {
            url: "https://jobs.lever.co/acme/10001/apply",
            text: "Full name is required",
            challenge: false,
            formErrors: 1,
            alerts: ["Full name is required"],
            formShown: true,
        };
        const page = scriptedPage({
            scans: [SIMPLE_FORM, SIMPLE_FORM, refused],
            states: [error, error, THANKS],
        });
        const {apps} = await runWith({page: page.page});
        expect(apps[0].status).toBe("sent");
        expect(
            page.scripts.filter((type) => type === "AP_SUBMIT")
        ).toHaveLength(2);
        expect(page.fills.at(-1)).toContain('"id":"f1"');
    });

    it("reads the page when Send never answers, instead of failing", async () => {
        const page = scriptedPage({
            scans: [SIMPLE_FORM],
            states: [THANKS],
            submitHangs: true,
        });
        const {apps} = await runWith({page: page.page});
        expect(apps[0].status).toBe("sent");
    });

    it("takes a receipt in the employer's own words, quoted from the page", async () => {
        const page = scriptedPage({
            scans: [SIMPLE_FORM],
            states: [
                {
                    url: "https://jobs.lever.co/acme/10001/apply",
                    text: "Listo. Acme ya tiene tus datos para el puesto.",
                    challenge: false,
                    formShown: false,
                },
            ],
        });
        const read: string[] = [];
        const {apps} = await runWith({
            page: page.page,
            receipt: async (text) => {
                read.push(text);
                return "Acme ya tiene tus datos para el puesto.";
            },
        });
        expect(read).toHaveLength(1);
        expect(apps[0].status).toBe("sent");
    });

    it("never reads a receipt while the form is still on screen", async () => {
        const page = scriptedPage({
            scans: [SIMPLE_FORM],
            states: [
                {
                    url: "https://jobs.lever.co/acme/10001/apply",
                    text: "Submit application",
                    challenge: false,
                    formShown: true,
                },
            ],
        });
        const receipt = jest.fn(async () => "Submit application");
        const {apps} = await runWith({page: page.page, receipt});
        expect(receipt).not.toHaveBeenCalled();
        expect(apps[0].handoff?.reason).toBe("unconfirmed");
    });
});

describe("ScoutRun, sending again what never confirmed", () => {
    it("sends an unconfirmed application again when the person says so", async () => {
        const unconfirmed: Application = {
            id: "https://jobs.lever.co/acme/10001",
            posting: {
                id: "https://jobs.lever.co/acme/10001",
                board: "lever",
                company: "Acme",
                title: "React Native Engineer",
                location: "Remote",
                postingUrl: "https://jobs.lever.co/acme/10001",
                applyUrl: "https://jobs.lever.co/acme/10001/apply",
            },
            status: "needs-you",
            updatedAt: 1,
            verdict: "apply",
            matchPercentage: 82,
            handoff: {
                reason: "unconfirmed",
                detail: "Send was pressed, but the page never confirmed it.",
            },
        } as Application;
        const page = fakePage(SIMPLE_FORM);
        const events: ScoutEvent[] = [];
        await new ScoutRun(
            ports({page: page.page}),
            {...DEFAULT_SETTINGS, dwellMs: 0},
            (e) => events.push(e),
            [unconfirmed]
        ).resumeWaiting(
            [unconfirmed],
            data,
            {
                [unconfirmed.id]: {
                    resume,
                    coverLetter: {
                        fullName: "Ana Quispe",
                        roleTitle: "React Native Engineer",
                        company: "Acme",
                        hiringManager: "Hiring Manager",
                        intro: "Hi",
                        bodyParagraphs: [],
                        closing: "Thanks",
                    },
                    letterBy: undefined,
                },
            },
            new AbortController().signal
        );
        const last = events
            .flatMap((e) => (e.type === "application" ? [e.application] : []))
            .at(-1);
        expect(last?.status).toBe("sent");
        expect(page.scripts).toContain("AP_SUBMIT");
    });
});
