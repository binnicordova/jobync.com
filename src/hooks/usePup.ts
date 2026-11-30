import {useAtom, useAtomValue} from "jotai";
import {useCallback, useEffect, useMemo, useRef, useState} from "react";
import {type Milestone, subjectOf} from "@/autopilot/application/milestones";
import {remainingBudget} from "@/autopilot/domain/budget";
import {activityOf, cuesOf} from "@/companion/application/fromAutopilot";
import type {CompanionPorts} from "@/companion/application/ports";
import {react} from "@/companion/application/react";
import {greetingFor, isNight} from "@/companion/domain/alive";
import {
    type CueRequest,
    type CueState,
    current,
    isPanting,
    NO_CUES,
} from "@/companion/domain/cue";
import {
    deriveWatch,
    describePose,
    poseOf,
    tapIntentOf,
} from "@/companion/domain/pose";
import {HOLDS, PANT_MS, PUP_NAME} from "@/companion/domain/tuning";
import {expoHaptics} from "@/companion/infrastructure/haptics";
import {expoVoice} from "@/companion/infrastructure/voice";
import {useAppPresence} from "@/hooks/useAppPresence";
import {useReducedMotion} from "@/hooks/useReducedMotion";
import {
    applicationsAtom,
    autopilotRunAtom,
    codeWaitAtom,
    waitingQuestionsAtom,
} from "@/stores/autopilotStore";
import {pupSeedAtom, pupSoundAtom, UNSET_SEED} from "@/stores/companionStore";

/** Where he stands on the trail while the run hasn't said yet. */
const TRAIL_START = 0.04;

/**
 * Wires the companion to the app: what he watches comes from the store,
 * what he reacts to comes from the run's live milestones (pass `onMilestone`
 * to useAutopilot), and his voice and nudges go through the device's ports.
 */
export const usePup = () => {
    const run = useAtomValue(autopilotRunAtom);
    const applications = useAtomValue(applicationsAtom);
    const waiting = useAtomValue(waitingQuestionsAtom);
    const codeWait = useAtomValue(codeWaitAtom);
    const [soundOn, setSoundOn] = useAtom(pupSoundAtom);
    const [seed, setSeed] = useAtom(pupSeedAtom);
    const still = useReducedMotion();

    const soundRef = useRef(soundOn);
    soundRef.current = soundOn;
    const ports = useMemo<CompanionPorts>(
        () => ({
            voice: expoVoice,
            haptics: expoHaptics,
            soundOn: () => soundRef.current,
        }),
        []
    );

    const [cues, setCues] = useState<CueState>(NO_CUES);
    const cuesRef = useRef(cues);
    const hearAll = useCallback(
        (requests: readonly CueRequest[]) => {
            if (requests.length === 0) return;
            const next = react(cuesRef.current, requests, ports, Date.now());
            cuesRef.current = next;
            setCues(next);
        },
        [ports]
    );
    const onMilestone = useCallback(
        (milestone: Milestone) => hearAll(cuesOf(milestone)),
        [hearAll]
    );
    /** A page loaded while he rests: he lifts his nose to it. */
    const notice = useCallback(() => hearAll([{kind: "notice"}]), [hearAll]);

    // Re-render when a cue lets go or he gets his breath back.
    const [clock, setClock] = useState(() => Date.now());
    // biome-ignore lint/correctness/useExhaustiveDependencies: each tick re-arms the timer for the next end (a cue, then the panting)
    useEffect(() => {
        const now = Date.now();
        const ends = [
            cues.active?.until,
            cues.lastBayAt === null
                ? undefined
                : cues.lastBayAt + HOLDS.bay + PANT_MS,
        ].filter((end): end is number => end !== undefined && end > now);
        if (ends.length === 0) return;
        const timer = setTimeout(
            () => setClock(Date.now()),
            Math.min(...ends) - now + 20
        );
        return () => clearTimeout(timer);
    }, [cues, clock]);

    const [night, setNight] = useState(() => isNight(new Date()));
    useEffect(() => {
        const timer = setInterval(() => setNight(isNight(new Date())), 60_000);
        return () => clearInterval(timer);
    }, []);

    // Back after hours away: a wag.
    useAppPresence((awayMs) => {
        if (greetingFor(awayMs)) hearAll([{kind: "wag"}]);
    });

    // First use: his quirks are rolled once and kept.
    useEffect(() => {
        if (seed === UNSET_SEED) {
            setSeed(Math.floor(Math.random() * 2 ** 31));
        }
    }, [seed, setSeed]);

    const now = Date.now();
    const asks = Object.keys(waiting).length;
    const watch = deriveWatch({
        activity: activityOf(run.phase),
        asks,
        codeWait: Boolean(codeWait),
        budgetLeft: remainingBudget(applications),
    });
    const cue = current(cues, now);
    const pose = poseOf(watch, cue);
    const reading = applications.find((app) => app.status === "reading");
    const subject =
        cue?.subject ??
        (pose === "sniff-trail" && reading ? subjectOf(reading) : undefined);

    // How far along the trail: the share of this run's postings handled.
    const travelRef = useRef(TRAIL_START);
    if (run.phase === "planning" || run.phase === "discovering") {
        travelRef.current = TRAIL_START;
    } else if (run.progress && run.progress.total > 0) {
        const half = run.phase === "reading" ? 0.5 : 0;
        travelRef.current = Math.min(
            1,
            (run.progress.done + half) / run.progress.total
        );
    }

    return {
        pose,
        label: describePose(pose, {
            name: PUP_NAME,
            subject,
            asks,
            codeWait: Boolean(codeWait),
        }),
        intent: tapIntentOf(pose, {
            subjectId: cue?.subjectId,
            asks,
            codeWait: Boolean(codeWait),
        }),
        subjectApplication: cue?.subjectId
            ? applications.find((app) => app.id === cue.subjectId)
            : undefined,
        panting: isPanting(cues, now),
        night,
        seed: seed === UNSET_SEED ? 1 : seed,
        still,
        travel: travelRef.current,
        soundOn,
        toggleSound: () => setSoundOn((on) => !on),
        onMilestone,
        notice,
    };
};
