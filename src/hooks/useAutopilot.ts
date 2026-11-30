import {useAtom, useAtomValue, useSetAtom} from "jotai";
import {useCallback, useMemo, useRef} from "react";
import {Platform} from "react-native";
import {answerWithModels} from "@/autopilot/application/answerQuestions";
import {type Milestone, milestonesOf} from "@/autopilot/application/milestones";
import {
    buildSearchPlan,
    draftCoverLetter,
} from "@/autopilot/application/planAndWrite";
import {readReceipt} from "@/autopilot/application/readReceipt";
import {
    DEFAULT_SETTINGS,
    type Drafts,
    type ScoutEvent,
    type ScoutPorts,
    ScoutRun,
    type ScoutSettings,
} from "@/autopilot/application/scoutRun";
import {type AnswerMemory, remember} from "@/autopilot/domain/answerMemory";
import {type Application, answersArrived} from "@/autopilot/domain/application";
import {situationOf, waitsOnPerson} from "@/autopilot/domain/situation";
import {
    defaultStanding,
    homeCountry,
    isStandingComplete,
    mergeStanding,
    type StandingAnswers,
} from "@/autopilot/domain/standingAnswers";
import type {SubmitMode} from "@/autopilot/domain/submissionPolicy";
import {pickCode} from "@/autopilot/domain/verificationCode";
import {discoverBoards} from "@/autopilot/infrastructure/boardDiscovery";
import {renderAttachments} from "@/autopilot/infrastructure/documentFiles";
import {jobBoards} from "@/autopilot/infrastructure/jobBoards";
import {BrowserPageDriver} from "@/autopilot/infrastructure/pageDriver";
import {triageJobPosting} from "@/career/application/triageJobPosting";
import {
    buildDocumentDrafts,
    buildFallbackDrafts,
} from "@/services/documentDrafts";
import {
    answerMemoryAtom,
    answerSheetOpenAtom,
    applicationDraftsAtom,
    applicationsAtom,
    autopilotRunAtom,
    codeWaitAtom,
    isAutopilotBusy,
    lastAutopilotRunAtom,
    setupSheetOpenAtom,
    standingAnswersAtom,
    type WaitingQuestion,
    waitingQuestionsAtom,
} from "@/stores/autopilotStore";
import {userResumeDataAtom} from "@/stores/user";
import {VerificationCodes} from "../../modules/verification-codes";

/**
 * "auto" sends; "rehearse" fills everything and leaves the send button to the
 * person. Set EXPO_PUBLIC_AUTOPILOT_MODE=rehearse for demo and judge builds.
 */
const MODE: SubmitMode =
    process.env.EXPO_PUBLIC_AUTOPILOT_MODE === "rehearse" ? "rehearse" : "auto";

export const AUTOPILOT_SETTINGS: ScoutSettings = {
    ...DEFAULT_SETTINGS,
    mode: MODE,
    canSubmit: Platform.OS !== "web",
};

/**
 * Where opening an application took the person: its page in the browser,
 * the answer sheet, or a new run (a fresh security code).
 */
export type OpenedIn = "page" | "sheet" | "run";

/** Run again on its own when the last run is older than this. */
export const AUTO_RUN_INTERVAL_MS = 12 * 60 * 60 * 1000;

const sleep = (ms: number, signal?: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, ms);
        signal?.addEventListener("abort", () => {
            clearTimeout(timer);
            reject(new Error("stopped"));
        });
    });

type Browser = {
    navigate: (url: string) => void;
    inject: (script: string) => void;
};

type Options = {
    /** Called with what just happened in a live run (never for stored data). */
    readonly onMilestone?: (milestone: Milestone) => void;
};

/**
 * Wires the autopilot to the screen: its ports, its store, and the visible
 * browser it drives. The screen forwards onLoadEnd and onMessage to it.
 */
export const useAutopilot = (browser: Browser, options: Options = {}) => {
    // Held in a ref so a new callback never rebuilds the ports or the run.
    const milestoneRef = useRef(options.onMilestone);
    milestoneRef.current = options.onMilestone;
    const [run, setRun] = useAtom(autopilotRunAtom);
    const setApplications = useSetAtom(applicationsAtom);
    const setDrafts = useSetAtom(applicationDraftsAtom);
    const setLastRun = useSetAtom(lastAutopilotRunAtom);
    const resumeData = useAtomValue(userResumeDataAtom);
    const applications = useAtomValue(applicationsAtom);
    const drafts = useAtomValue(applicationDraftsAtom);
    const [memory, setMemory] = useAtom(answerMemoryAtom);
    const [waiting, setWaiting] = useAtom(waitingQuestionsAtom);
    const [sheetOpen, setSheetOpen] = useAtom(answerSheetOpenAtom);
    // Read by the run at each form, so answers given mid-run count at once.
    const memoryRef = useRef<AnswerMemory>(memory);
    memoryRef.current = memory;
    const [standing, setStanding] = useAtom(standingAnswersAtom);
    const [setupOpen, setSetupOpen] = useAtom(setupSheetOpenAtom);
    // What the person answered, with what their resume already settles
    // (age, government ties, clearance, start date) filling the gaps.
    const effectiveStanding = useMemo(
        () =>
            resumeData
                ? mergeStanding(
                      standing,
                      defaultStanding(
                          resumeData.resumeText,
                          resumeData.profile.location
                      )
                  )
                : standing,
        [standing, resumeData]
    );
    const standingRef = useRef<StandingAnswers>(effectiveStanding);
    standingRef.current = effectiveStanding;
    const waitingRef = useRef<Record<string, WaitingQuestion>>(waiting);

    // The browser callbacks change every render; the driver keeps one identity.
    const browserRef = useRef(browser);
    browserRef.current = browser;
    const driver = useMemo(
        () =>
            new BrowserPageDriver({
                navigate: (url) => browserRef.current.navigate(url),
                inject: (script) => browserRef.current.inject(script),
            }),
        []
    );
    const controllerRef = useRef<AbortController | null>(null);
    const [codeWait, setCodeWait] = useAtom(codeWaitAtom);
    const loggedReaderRef = useRef(false);
    if (__DEV__ && !loggedReaderRef.current) {
        loggedReaderRef.current = true;
        console.log(
            `[Codes] reader ${VerificationCodes ? "available" : "not available"}; access ${VerificationCodes?.hasAccess() ? "on" : "off"}`
        );
    }
    // A code the person pasted, waiting for the form that asked for it.
    const pastedCodeRef = useRef<{code: string; at: number} | null>(null);
    const mirrorRef = useRef<Application[]>([]);
    const draftsRef = useRef<Record<string, Drafts>>({});

    const ports: ScoutPorts = useMemo(
        () => ({
            plan: (data) => buildSearchPlan(data.profile),
            discover: discoverBoards,
            boards: jobBoards,
            triage: (input) => triageJobPosting(input, "on-request"),
            coverLetter: ({data, analysis, posting}, signal) =>
                draftCoverLetter(
                    {
                        profile: data.profile,
                        company: analysis.company,
                        title: analysis.title,
                        posting,
                    },
                    signal
                ),
            tailorResume: async (analysis, url, data) =>
                (await buildDocumentDrafts(analysis, url, data))?.drafts
                    .resume ?? buildFallbackDrafts(analysis, data).resume,
            attachments: renderAttachments,
            page: driver,
            codes: async ({since, hints, signal}) => {
                // Up to three minutes: the email or SMS usually lands in seconds.
                const deadline = Date.now() + 3 * 60 * 1000;
                while (Date.now() < deadline && !signal.aborted) {
                    const pasted = pastedCodeRef.current;
                    if (pasted && pasted.at >= since) {
                        pastedCodeRef.current = null;
                        return pasted.code;
                    }
                    if (VerificationCodes?.hasAccess()) {
                        const code = pickCode(
                            VerificationCodes.recent(since - 5000),
                            since,
                            hints
                        );
                        if (code) return code;
                    }
                    await sleep(2500, signal).catch(() => undefined);
                }
                return null;
            },
            memory: () => memoryRef.current,
            standing: () => standingRef.current,
            answer: (fields, context, signal) =>
                answerWithModels(fields, context, signal),
            receipt: (text, signal) => readReceipt(text, signal),
            sleep,
            now: Date.now,
        }),
        [driver]
    );

    const applyEvent = useCallback(
        (event: ScoutEvent) => {
            switch (event.type) {
                case "phase":
                    setRun((state) => ({
                        ...state,
                        phase: event.phase,
                        detail: event.detail,
                        progress: event.progress ?? null,
                    }));
                    return;
                case "plan":
                    setRun((state) => ({
                        ...state,
                        plan: event.plan,
                        planBy: event.source,
                    }));
                    return;
                case "application": {
                    const list = mirrorRef.current;
                    const index = list.findIndex(
                        (app) => app.id === event.application.id
                    );
                    mirrorRef.current =
                        index >= 0
                            ? list.map((app, i) =>
                                  i === index ? event.application : app
                              )
                            : [...list, event.application];
                    setApplications(mirrorRef.current);
                    return;
                }
                case "drafts":
                    draftsRef.current = {
                        ...draftsRef.current,
                        [event.id]: event.drafts,
                    };
                    setDrafts(draftsRef.current);
                    return;
                case "learned": {
                    // The second brain grows: next time, no model is needed.
                    let next = memoryRef.current;
                    for (const learned of event.answers) {
                        next = remember(
                            next,
                            learned.question,
                            learned.answer,
                            Date.now(),
                            "resume"
                        );
                    }
                    memoryRef.current = next;
                    setMemory(next);
                    return;
                }
                case "code-needed":
                    setCodeWait({id: event.id, company: event.company});
                    return;
                case "code-done":
                    setCodeWait(null);
                    return;
                case "questions": {
                    const company =
                        mirrorRef.current.find((app) => app.id === event.id)
                            ?.posting.company ?? "";
                    const next = {...waitingRef.current};
                    for (const question of event.questions) {
                        const known = next[question.key];
                        next[question.key] = {
                            ...(known ?? question),
                            options: known?.options.length
                                ? known.options
                                : question.options,
                            applicationIds: [
                                ...new Set([
                                    ...(known?.applicationIds ?? []),
                                    event.id,
                                ]),
                            ],
                            companies: [
                                ...new Set(
                                    [
                                        ...(known?.companies ?? []),
                                        company,
                                    ].filter(Boolean)
                                ),
                            ],
                        };
                    }
                    waitingRef.current = next;
                    setWaiting(next);
                    return;
                }
            }
        },
        [setRun, setApplications, setDrafts, setWaiting, setMemory, setCodeWait]
    );

    // Milestones are read against the state before the event lands.
    const onEvent = useCallback(
        (event: ScoutEvent) => {
            const milestones = milestonesOf(event, {
                previous:
                    event.type === "application"
                        ? mirrorRef.current.find(
                              (app) => app.id === event.application.id
                          )
                        : undefined,
                waitingKeys: new Set(Object.keys(waitingRef.current)),
            });
            applyEvent(event);
            for (const milestone of milestones)
                milestoneRef.current?.(milestone);
        },
        [applyEvent]
    );

    const busy = isAutopilotBusy(run.phase);

    // A run in progress holds the browser: answers given meanwhile are sent
    // the moment it ends.
    const answeredMidRunRef = useRef(false);
    const resumeAnsweredRef = useRef<() => Promise<void>>(
        async () => undefined
    );

    const start = useCallback(async () => {
        if (controllerRef.current || !resumeData) return;
        const controller = new AbortController();
        controllerRef.current = controller;
        mirrorRef.current = applications;
        draftsRef.current = drafts;
        waitingRef.current = waiting;
        setLastRun(Date.now());
        try {
            await new ScoutRun(
                ports,
                AUTOPILOT_SETTINGS,
                onEvent,
                applications
            ).run(resumeData, controller.signal);
        } finally {
            controllerRef.current = null;
        }
        if (answeredMidRunRef.current && !controller.signal.aborted) {
            answeredMidRunRef.current = false;
            await resumeAnsweredRef.current();
        }
    }, [resumeData, applications, drafts, waiting, ports, onEvent, setLastRun]);

    /**
     * Sends again every application that stopped on questions: each form is
     * scanned afresh, so new setup or saved answers fill what they can.
     */
    const retryWaiting = useCallback(async () => {
        if (!resumeData || controllerRef.current) return false;
        const current = mirrorRef.current.length
            ? mirrorRef.current
            : applications;
        const waitingApps = current.filter(
            (app) => situationOf(app) === "needs-answers"
        );
        if (waitingApps.length === 0) return false;
        mirrorRef.current = current;
        draftsRef.current = {...drafts, ...draftsRef.current};
        const controller = new AbortController();
        controllerRef.current = controller;
        try {
            await new ScoutRun(
                ports,
                AUTOPILOT_SETTINGS,
                onEvent,
                current
            ).resumeWaiting(
                waitingApps,
                resumeData,
                draftsRef.current,
                controller.signal
            );
        } finally {
            controllerRef.current = null;
        }
        return true;
    }, [resumeData, applications, drafts, ports, onEvent]);

    /** Setup answered: remember it, then send what waited and keep looking. */
    const saveStanding = useCallback(
        async (answers: StandingAnswers) => {
            const saved = {...answers, savedAt: Date.now()};
            standingRef.current = saved;
            setStanding(saved);
            setSetupOpen(false);
            await retryWaiting();
            setLastRun(0);
        },
        [setStanding, setSetupOpen, retryWaiting, setLastRun]
    );

    /** Sends every application whose questions all have answers now. */
    const resumeAnswered = useCallback(async () => {
        if (!resumeData || controllerRef.current) return;
        const current = mirrorRef.current.length
            ? mirrorRef.current
            : applications;
        const ready = current.filter((app) =>
            answersArrived(app, (key) => Boolean(memoryRef.current[key]))
        );
        if (ready.length === 0) return;
        mirrorRef.current = current;
        draftsRef.current = {...drafts, ...draftsRef.current};
        const controller = new AbortController();
        controllerRef.current = controller;
        try {
            await new ScoutRun(
                ports,
                AUTOPILOT_SETTINGS,
                onEvent,
                current
            ).resumeWaiting(
                ready,
                resumeData,
                draftsRef.current,
                controller.signal
            );
        } finally {
            controllerRef.current = null;
        }
    }, [resumeData, applications, drafts, ports, onEvent]);
    resumeAnsweredRef.current = resumeAnswered;

    /**
     * The person answered: remember it on the device, then send every
     * application that was waiting only for those answers. No more taps.
     */
    const saveAnswers = useCallback(
        async (answers: Readonly<Record<string, string>>) => {
            let nextMemory = memoryRef.current;
            const nextWaiting = {...waitingRef.current};
            for (const [key, answer] of Object.entries(answers)) {
                const question = nextWaiting[key];
                if (!question || !answer.trim()) continue;
                nextMemory = remember(
                    nextMemory,
                    question.question,
                    answer,
                    Date.now(),
                    "person",
                    key
                );
                delete nextWaiting[key];
            }
            memoryRef.current = nextMemory;
            waitingRef.current = nextWaiting;
            setMemory(nextMemory);
            setWaiting(nextWaiting);
            setSheetOpen(Object.keys(nextWaiting).length > 0);

            if (controllerRef.current) {
                answeredMidRunRef.current = true;
                return;
            }
            await resumeAnswered();
        },
        [setMemory, setWaiting, setSheetOpen, resumeAnswered]
    );

    const stop = useCallback(() => controllerRef.current?.abort(), []);

    /** Opens a handed-over application's form and fills what the resume answers. */
    const prefill = useCallback(
        async (application: Application) => {
            const saved = drafts[application.id];
            // The web can't fill another site's form, and a form with no
            // drafts has nothing to fill: open the page for the person.
            if (
                !AUTOPILOT_SETTINGS.canSubmit ||
                !resumeData ||
                !saved ||
                controllerRef.current
            ) {
                browserRef.current.navigate(application.posting.applyUrl);
                return;
            }
            const controller = new AbortController();
            controllerRef.current = controller;
            try {
                await new ScoutRun(
                    ports,
                    AUTOPILOT_SETTINGS,
                    () => undefined,
                    applications
                ).prefill(application, resumeData, saved, controller.signal);
            } catch (error) {
                console.warn("[Autopilot] prefill failed", error);
            } finally {
                controllerRef.current = null;
            }
        },
        [drafts, resumeData, ports, applications]
    );

    /** Sends one handed-over application again (a fresh code is read). */
    const retry = useCallback(
        async (application: Application) => {
            if (!resumeData || controllerRef.current) return;
            const controller = new AbortController();
            controllerRef.current = controller;
            mirrorRef.current = mirrorRef.current.length
                ? mirrorRef.current
                : applications;
            draftsRef.current = {...drafts, ...draftsRef.current};
            try {
                await new ScoutRun(
                    ports,
                    AUTOPILOT_SETTINGS,
                    onEvent,
                    mirrorRef.current
                ).resumeWaiting(
                    [application],
                    resumeData,
                    draftsRef.current,
                    controller.signal
                );
            } finally {
                controllerRef.current = null;
            }
        },
        [resumeData, applications, drafts, ports, onEvent]
    );

    /**
     * What opening an application means, wherever it is opened from: the
     * queue's row or the companion. Read from its situation, once.
     */
    const open = useCallback(
        (application: Application): OpenedIn => {
            const situation = situationOf(application);
            if (situation === "send-again") {
                void retry(application);
                return "run";
            }
            // Questions still waiting: ask them. All answered: open the form.
            if (
                situation === "needs-answers" &&
                Object.values(waitingRef.current).some((question) =>
                    question.applicationIds.includes(application.id)
                )
            ) {
                setSheetOpen(true);
                return "sheet";
            }
            if (waitsOnPerson(situation) || situation === "rehearsed") {
                void prefill(application);
            } else {
                browserRef.current.navigate(application.posting.postingUrl);
            }
            return "page";
        },
        [retry, prefill, setSheetOpen]
    );

    return {
        run,
        busy,
        applications,
        start,
        stop,
        prefill,
        memory,
        standing: effectiveStanding,
        standingComplete: isStandingComplete(effectiveStanding),
        setupOpen,
        openSetup: () => setSetupOpen(true),
        closeSetup: () => setSetupOpen(false),
        saveStanding,
        homeCountry: resumeData
            ? homeCountry(resumeData.profile.location)
            : null,
        waitingQuestions: Object.values(waiting),
        codeWait,
        submitCode: (code: string) => {
            pastedCodeRef.current = {
                code: code.replace(/\s|-/g, ""),
                at: Date.now(),
            };
        },
        retry,
        open,
        sheetOpen,
        openSheet: () => setSheetOpen(true),
        closeSheet: () => setSheetOpen(false),
        saveAnswers,
        canSubmit: AUTOPILOT_SETTINGS.canSubmit,
        mode: AUTOPILOT_SETTINGS.mode,
        onLoadEnd: () => driver.notifyLoadEnd(),
        onMessage: (data: string) => driver.handleMessage(data),
    };
};
