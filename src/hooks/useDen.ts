import {useAtomValue} from "jotai";
import {DEFAULT_WEEKLY_BUDGET, sentThisWeek} from "@/autopilot/domain/budget";
import {
    byAttention,
    situationOf,
    waitsOnPerson,
} from "@/autopilot/domain/situation";
import {firstLine} from "@/companion/domain/story";
import {briefOf} from "@/components/Den/brief";
import {AUTO_RUN_INTERVAL_MS, type useAutopilot} from "@/hooks/useAutopilot";
import type {usePupStory} from "@/hooks/usePupStory";
import {lastAutopilotRunAtom} from "@/stores/autopilotStore";

/** One word, on a capsule: how sending works in this build. */
const REHEARSAL = {
    label: "Rehearsal",
    hint: "Rehearsal build: forms are filled, never sent.",
};
const WEB = {
    label: "Sends from your phone",
    hint: "On the web he finds, judges and writes. Sending happens on your phone.",
};

export type Stat = {readonly value: number; readonly label: string};

/** Everything the den shows, read from the autopilot and his story. */
export const useDen = (
    autopilot: ReturnType<typeof useAutopilot>,
    story: ReturnType<typeof usePupStory>,
    hasProfile: boolean,
    /** Whether he may read security codes from notifications. */
    codeReaderOn: boolean
) => {
    const lastRun = useAtomValue(lastAutopilotRunAtom);
    const now = Date.now();
    const {applications, run, busy, waitingQuestions} = autopilot;
    const trail = story.trail;
    const sent = sentThisWeek(applications, now);

    const brief = briefOf({
        hasProfile,
        busy,
        phase: run.phase,
        runDetail: run.detail,
        progress: run.progress,
        reading:
            applications.find((application) => application.status === "reading")
                ?.posting.company ?? null,
        found: trail && busy ? trail.pointed.length : 0,
        asks: waitingQuestions.length,
        askingApplications: new Set(
            waitingQuestions.flatMap((question) => question.applicationIds)
        ).size,
        codeWait: autopilot.codeWait,
        codeReaderOn,
        sentThisWeek: sent,
        budget: DEFAULT_WEEKLY_BUDGET,
        // A rehearsal's filled forms wait on no one: never "needs you".
        waiting: byAttention(applications).filter((application) =>
            waitsOnPerson(situationOf(application))
        ),
        nextSearchInMs:
            hasProfile && lastRun > 0
                ? Math.max(0, lastRun + AUTO_RUN_INTERVAL_MS - now)
                : null,
    });

    // The last trail in three numbers; the sentences are for screen readers.
    const stats: readonly Stat[] | null =
        hasProfile && (trail || sent > 0)
            ? [
                  {value: sent, label: "Sent"},
                  {value: trail?.pointed.length ?? 0, label: "Found"},
                  {value: trail?.read ?? 0, label: "Read"},
              ]
            : null;
    const newest = trail?.firsts[trail.firsts.length - 1];
    const newestFirst = newest ? story.firsts[newest] : undefined;

    return {
        brief,
        notice: !autopilot.canSubmit
            ? WEB
            : autopilot.mode === "rehearse"
              ? REHEARSAL
              : null,
        stats,
        storyLabel: story.lines.join(" "),
        /** His newest first, one line, on the trail it happened. */
        first: newest && newestFirst ? firstLine(newest, newestFirst) : null,
    };
};
