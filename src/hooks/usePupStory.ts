import {useAtom, useAtomValue} from "jotai";
import {useCallback, useEffect, useRef} from "react";
import type {Milestone} from "@/autopilot/application/milestones";
import {remainingBudget} from "@/autopilot/domain/budget";
import {trailEventOf} from "@/companion/application/fromAutopilot";
import {
    chaptersOf,
    endTrail,
    type FirstKind,
    type Firsts,
    firstKindOf,
    follow,
    markFirst,
    noteFirst,
    retell,
    startTrail,
    type Trail,
} from "@/companion/domain/story";
import {
    applicationsAtom,
    autopilotRunAtom,
    isAutopilotBusy,
} from "@/stores/autopilotStore";
import {pupFirstsAtom, pupTrailAtom} from "@/stores/companionStore";
import {userHasResumeProfileAtom} from "@/stores/user";

/**
 * Keeps his trail log: a run starts a trail, its live milestones fill it, its
 * end brings him home. Firsts are noted once, on the trail they happened on.
 * Pass `record` to useAutopilot next to the cues, and call `taught` when the
 * person answers his questions.
 */
export const usePupStory = () => {
    const run = useAtomValue(autopilotRunAtom);
    const applications = useAtomValue(applicationsAtom);
    const hasProfile = useAtomValue(userHasResumeProfileAtom);
    const [trail, setTrail] = useAtom(pupTrailAtom);
    const [firsts, setFirsts] = useAtom(pupFirstsAtom);

    // Milestones arrive faster than renders: keep the latest by hand.
    const trailRef = useRef<Trail | null>(trail);
    const firstsRef = useRef<Firsts>(firsts);
    const save = useCallback(
        (next: Trail | null) => {
            trailRef.current = next;
            void setTrail(next);
        },
        [setTrail]
    );
    /** Notes a first and marks it on the trail; false if it had happened. */
    const first = useCallback(
        (kind: FirstKind, company?: string, at = Date.now()) => {
            const next = noteFirst(firstsRef.current, kind, {at, company});
            if (next === firstsRef.current) return false;
            firstsRef.current = next;
            void setFirsts(next);
            if (trailRef.current) save(markFirst(trailRef.current, kind));
            return true;
        },
        [setFirsts, save]
    );

    const record = useCallback(
        (milestone: Milestone) => {
            const event = trailEventOf(milestone);
            if (!event) return;
            save(follow(trailRef.current ?? startTrail(Date.now()), event));
            const kind = firstKindOf(event);
            if (kind)
                first(kind, "company" in event ? event.company : undefined);
        },
        [save, first]
    );

    // A run sets off a new trail; its end brings him home.
    const phaseRef = useRef(run.phase);
    // biome-ignore lint/correctness/useExhaustiveDependencies: only a phase change starts or ends a trail
    useEffect(() => {
        const previous = phaseRef.current;
        phaseRef.current = run.phase;
        if (previous === run.phase) return;
        if (run.phase === "planning") {
            save(startTrail(Date.now()));
            return;
        }
        if (isAutopilotBusy(previous) && !isAutopilotBusy(run.phase)) {
            if (trailRef.current) save(endTrail(trailRef.current, Date.now()));
            if (run.phase === "done") first("trail");
        }
    }, [run.phase]);

    // His scent dates from the resume; for someone who had one before this
    // story began, from the oldest thing he handled for them.
    useEffect(() => {
        if (!hasProfile || firstsRef.current.scent) return;
        const oldest = Math.min(
            Date.now(),
            ...applications.map((application) => application.updatedAt)
        );
        first("scent", undefined, oldest);
    }, [hasProfile, applications, first]);

    // The week's budget, spent for the first time.
    const left = remainingBudget(applications);
    useEffect(() => {
        if (left === 0) first("week");
    }, [left, first]);

    const busy = isAutopilotBusy(run.phase);
    return {
        trail,
        /** What the last trail was, in a few lines. Empty while he's out. */
        lines: trail && !busy ? retell(trail) : [],
        chapters: chaptersOf(firsts),
        firsts,
        record,
        /** The person answered his questions: they taught him. */
        taught: () => first("answer"),
        /** An employer answered an application he sent. */
        heard: (kind: "interview" | "offer", company: string, at: number) =>
            first(kind, company, at),
    };
};
