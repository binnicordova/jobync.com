import type {RunPhase, RunProgress} from "@/autopilot/application/scoutRun";
import type {Application} from "@/autopilot/domain/application";
import {situationOf} from "@/autopilot/domain/situation";
import {listOf} from "@/companion/domain/story";
import {PUP_NAME} from "@/companion/domain/tuning";
import {HANDOFF_SHORT} from "@/components/situationDisplay";

/**
 * The few words under Hubert: a headline of a few words, one quieter line,
 * and at most one thing to do, named by its verb. Plain words about him,
 * never words put in his mouth.
 */
export type DenAction =
    | {readonly kind: "add-resume"; readonly label: string}
    | {readonly kind: "answer"; readonly label: string}
    | {
          readonly kind: "open";
          readonly label: string;
          readonly application: Application;
      }
    | {readonly kind: "search"; readonly label: string}
    | {readonly kind: "stop"; readonly label: string};

export type Brief = {
    readonly headline: string;
    readonly detail?: string;
    /** The one filled button. */
    readonly action?: DenAction;
    /** A text button, for what can wait. */
    readonly quiet?: DenAction;
};

export type BriefInput = {
    readonly hasProfile: boolean;
    readonly busy: boolean;
    readonly phase: RunPhase | "idle";
    readonly runDetail: string;
    readonly progress: RunProgress | null;
    /** The company of the posting being read now. */
    readonly reading: string | null;
    /** Good fits found on the trail so far. */
    readonly found: number;
    readonly asks: number;
    readonly askingApplications: number;
    readonly codeWait: {readonly company: string} | null;
    readonly codeReaderOn: boolean;
    readonly sentThisWeek: number;
    readonly budget: number;
    /** What waits on the person, first by attention. */
    readonly waiting: readonly Application[];
    /** Until the next search starts on its own; null when none is due. */
    readonly nextSearchInMs: number | null;
};

const plural = (count: number, one: string, many: string) =>
    `${count} ${count === 1 ? one : many}`;

const HOUR = 60 * 60 * 1000;

export const inHours = (ms: number): string =>
    ms < HOUR ? "within the hour" : `in ${Math.round(ms / HOUR)} h`;

/** The button for the application that waits first, named after its company. */
const openFor = (application: Application): DenAction | undefined => {
    const company = application.posting.company;
    const open = (label: string): DenAction => ({
        kind: "open",
        label,
        application,
    });
    switch (situationOf(application)) {
        case "send-again":
            return open("Send again");
        case "finish-there":
            return open(`Finish ${company}`);
        // It may have gone out: the app asks before sending it twice.
        case "check-email":
            return open("Send again");
        default:
            return open(`Open ${company}`);
    }
};

/** Why one waits, in a few words. */
const reasonOf = (application: Application): string | undefined =>
    application.handoff ? HANDOFF_SHORT[application.handoff.reason] : undefined;

const companies = (applications: readonly Application[]) => [
    ...new Set(applications.map((application) => application.posting.company)),
];

const running = (input: BriefInput): Pick<Brief, "headline" | "detail"> => {
    if (input.phase === "planning") return {headline: "Reading your resume"};
    if (input.phase === "discovering") return {headline: "Searching"};
    const where = input.progress
        ? `${Math.min(input.progress.done + 1, input.progress.total)} of ${input.progress.total}`
        : null;
    return {
        headline: input.reading ? `Reading ${input.reading}` : "Reading",
        detail:
            [where, input.found > 0 ? `${input.found} found` : null]
                .filter(Boolean)
                .join(" · ") || undefined,
    };
};

export const briefOf = (input: BriefInput): Brief => {
    const stop: DenAction = {kind: "stop", label: "Stop"};

    if (!input.hasProfile) {
        return {
            headline: `${PUP_NAME} applies for you`,
            detail: "He starts from your resume.",
            action: {kind: "add-resume", label: "Add resume"},
        };
    }

    if (input.codeWait) {
        return {
            headline: "Security code",
            detail: input.codeReaderOn
                ? `From ${input.codeWait.company} · reading it`
                : `From ${input.codeWait.company} · paste it below`,
            quiet: input.busy ? stop : undefined,
        };
    }

    if (input.asks > 0) {
        return {
            headline: plural(input.asks, "question", "questions"),
            detail: `${plural(input.askingApplications, "application waits", "applications wait")}`,
            action: {kind: "answer", label: "Answer"},
            quiet: input.busy ? stop : undefined,
        };
    }

    if (input.busy) return {...running(input), quiet: stop};

    const top = input.waiting[0];
    if (top) {
        const one = input.waiting.length === 1;
        return {
            headline: one
                ? `${top.posting.company} needs you`
                : `${input.waiting.length} need you`,
            detail: one ? reasonOf(top) : listOf(companies(input.waiting), 3),
            action: openFor(top),
            // What waits never blocks the next search.
            quiet: {kind: "search", label: "Search now"},
        };
    }

    if (input.phase === "failed") {
        return {
            headline: "Search failed",
            detail: input.runDetail || undefined,
            quiet: {kind: "search", label: "Try again"},
        };
    }

    if (input.sentThisWeek >= input.budget) {
        return {
            headline: `${input.budget} sent this week`,
            detail: "Back on Monday",
        };
    }

    return {
        headline: input.phase === "stopped" ? "Stopped" : "All caught up",
        detail:
            input.nextSearchInMs === null
                ? undefined
                : `Next search ${inHours(input.nextSearchInMs)}`,
        quiet: {kind: "search", label: "Search now"},
    };
};
