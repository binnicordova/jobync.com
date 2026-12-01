import {atom} from "jotai";
import {atomWithStorage} from "jotai/utils";
import type {InferenceSource} from "@/ai";
import type {
    Drafts,
    RunPhase,
    RunProgress,
} from "@/autopilot/application/scoutRun";
import type {
    AnswerMemory,
    PendingQuestion,
} from "@/autopilot/domain/answerMemory";
import type {Application} from "@/autopilot/domain/application";
import type {SearchPlan} from "@/autopilot/domain/searchPlan";
import {
    EMPTY_STANDING,
    type StandingAnswers,
} from "@/autopilot/domain/standingAnswers";
import {storage} from "@/utils/storage";

/** Every posting the autopilot has handled, newest last. Kept across launches. */
export const applicationsAtom = atomWithStorage<Application[]>(
    "autopilot_applications",
    [],
    storage,
    {getOnInit: true}
);

/** Letter and resume per application, for handing over and re-filling. */
export const applicationDraftsAtom = atomWithStorage<Record<string, Drafts>>(
    "autopilot_drafts",
    {},
    storage,
    {getOnInit: true}
);

/** Aroo asked once for notification access to read security codes. */
export const codeAccessAskedAtom = atomWithStorage<boolean>(
    "code_access_asked",
    false,
    storage,
    {getOnInit: true}
);

/** Employer replies are read up to this time (epoch ms); older ones are already kept. */
export const repliesReadUntilAtom = atomWithStorage<number>(
    "replies_read_until",
    0,
    storage,
    {getOnInit: true}
);

/** When the last run started, so the app runs on its own at most twice a day. */
export const lastAutopilotRunAtom = atomWithStorage<number>(
    "autopilot_last_run",
    0,
    storage,
    {getOnInit: true}
);

export type AutopilotRunState = {
    readonly phase: RunPhase | "idle";
    readonly detail: string;
    readonly plan: SearchPlan | null;
    readonly planBy: InferenceSource | null;
    /** Postings handled out of those found, while reading and when done. */
    readonly progress: RunProgress | null;
};

export const autopilotRunAtom = atom<AutopilotRunState>({
    phase: "idle",
    detail: "",
    plan: null,
    planBy: null,
    progress: null,
});

export const isAutopilotBusy = (phase: AutopilotRunState["phase"]) =>
    phase === "planning" || phase === "discovering" || phase === "reading";

/**
 * The person's answers to application questions ("second brain"). Kept only
 * on this device; the device model reads them, the cloud never does.
 */
export const answerMemoryAtom = atomWithStorage<AnswerMemory>(
    "answer_memory",
    {},
    storage,
    {getOnInit: true}
);

/** A question waiting for the person, and the applications waiting on it. */
export type WaitingQuestion = PendingQuestion & {
    readonly applicationIds: readonly string[];
    readonly companies: readonly string[];
};

export const waitingQuestionsAtom = atomWithStorage<
    Record<string, WaitingQuestion>
>("waiting_questions", {}, storage, {getOnInit: true});

/** The ask-once sheet. */
export const answerSheetOpenAtom = atom(false);

/** Answered once at setup: what nearly every form asks and no resume says. */
export const standingAnswersAtom = atomWithStorage<StandingAnswers>(
    "standing_answers",
    EMPTY_STANDING,
    storage,
    {getOnInit: true}
);

/** The setup sheet: standing answers, asked once before the first run. */
export const setupSheetOpenAtom = atom(false);

/** A form waiting for a security code right now (one at a time). */
export const codeWaitAtom = atom<{
    readonly id: string;
    readonly company: string;
} | null>(null);
