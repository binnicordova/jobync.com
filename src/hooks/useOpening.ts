import {useAtom, useAtomValue} from "jotai";
import {useCallback, useEffect, useRef, useState} from "react";
import {sentThisWeek} from "@/autopilot/domain/budget";
import {
    type Beat,
    isUntold,
    openingLength,
    openingOf,
} from "@/companion/domain/opening";
import {useAppPresence} from "@/hooks/useAppPresence";
import {useScreenReader} from "@/hooks/useScreenReader";
import {applicationsAtom} from "@/stores/autopilotStore";
import {
    pupOpenedAtAtom,
    pupToldAtom,
    pupTrailAtom,
} from "@/stores/companionStore";

/**
 * Runs the opening once per launch: decided from what was stored when the
 * app opened, started as soon as the screen can draw him where the launch
 * screen did, and over at the last beat or at a tap. It also keeps note of
 * which trail the person has seen told, so none is replayed twice.
 */
type Plan = {
    readonly beats: readonly Beat[];
    /** The end of the trail the beats replay; 0 when they replay none. */
    readonly replays: number;
};

export const useOpening = ({
    ready,
    still,
}: {
    ready: boolean;
    still: boolean;
}) => {
    const trail = useAtomValue(pupTrailAtom);
    const applications = useAtomValue(applicationsAtom);
    const [toldUntil, setTold] = useAtom(pupToldAtom);
    const [lastOpenedAt, setOpenedAt] = useAtom(pupOpenedAtAtom);
    const active = useAppPresence();
    // Read at the moment of writing, so a later trail never lowers it.
    const toldRef = useRef(toldUntil);
    toldRef.current = toldUntil;
    const tell = useCallback(
        (until: number) => {
            if (until > toldRef.current) {
                toldRef.current = until;
                void setTold(until);
            }
        },
        [setTold]
    );

    // Saved values can arrive after the first render (the web hydrates
    // from the server's empty storage), so the plan is decided when the
    // opening starts, from what is stored by then.
    const launchedAt = useRef(Date.now()).current;
    const stored = useRef({trail, toldUntil, lastOpenedAt, applications});
    stored.current = {trail, toldUntil, lastOpenedAt, applications};
    const [plan, setPlan] = useState<Plan | null>(null);

    const [index, setIndex] = useState(0);
    const [startedAt, setStartedAt] = useState<number | null>(null);
    const [done, setDone] = useState(false);

    const finish = useCallback(() => setDone(true), []);

    // Reduce Motion and screen readers get no beats; both settings arrive late.
    const screenReader = useScreenReader();
    useEffect(() => {
        if (still || screenReader) finish();
    }, [still, screenReader, finish]);

    // Ready once means ready: a later layout change doesn't restart it.
    const [go, setGo] = useState(false);
    useEffect(() => {
        if (ready) setGo(true);
    }, [ready]);

    useEffect(() => {
        if (!go || plan) return;
        const now = Date.now();
        const saved = stored.current;
        setPlan({
            beats: openingOf({
                trail: saved.trail,
                toldUntil: saved.toldUntil,
                lastOpenedAt: saved.lastOpenedAt,
                sentThisWeek: sentThisWeek(saved.applications, now),
                still: false,
                now,
            }),
            replays: isUntold(saved.trail, saved.toldUntil)
                ? (saved.trail?.endedAt ?? 0)
                : 0,
        });
    }, [go, plan]);

    // The beats, one after another, from the moment he can be drawn.
    useEffect(() => {
        if (!plan || done) return;
        const start = Date.now();
        setStartedAt(start);
        const timers: ReturnType<typeof setTimeout>[] = [];
        let at = 0;
        plan.beats.forEach((beat, i) => {
            if (i > 0) timers.push(setTimeout(() => setIndex(i), at));
            at += beat.ms;
        });
        // With no beats, one frame at the launch spot so the walk to the den shows.
        timers.push(
            setTimeout(finish, Math.max(openingLength(plan.beats), 16))
        );
        return () => {
            for (const timer of timers) clearTimeout(timer);
        };
    }, [done, plan, finish]);

    // Once it's over: the replayed trail is told, and this open is noted.
    useEffect(() => {
        if (!done) return;
        if (plan && plan.replays > 0) tell(plan.replays);
        void setOpenedAt(Date.now());
    }, [done, plan, tell, setOpenedAt]);

    // A trail that ends while the app is in front was seen live. One that
    // ended before this launch wasn't, even if it loads late.
    const endedAt = trail?.endedAt ?? null;
    const activeRef = useRef(active);
    activeRef.current = active;
    useEffect(() => {
        if (endedAt === null || endedAt < launchedAt) return;
        if (activeRef.current) tell(endedAt);
    }, [endedAt, launchedAt, tell]);

    const beats = plan?.beats ?? [];
    const beat: Beat | null = done ? null : (beats[index] ?? null);
    const beatStartedAt =
        startedAt === null
            ? null
            : startedAt +
              beats.slice(0, index).reduce((sum, b) => sum + b.ms, 0);

    return {
        /** He is still at the launch spot, or playing a beat. */
        active: !done,
        done,
        beat,
        beatStartedAt,
        skip: finish,
    };
};
