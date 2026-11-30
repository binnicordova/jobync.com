import type {Pose} from "./pose";
import {
    BLINK_GAP_MS,
    FIDGET_GAP_MS,
    FIDGET_GAP_SETTLED_MS,
    GREET_AFTER_MS,
    VITALS,
    type Vitals,
} from "./tuning";

/**
 * What keeps him alive between the moments that matter: small habits while
 * resting, breath and blinks that change with what he is doing, and quirks
 * that make each person's companion a little different. Never needs: nothing
 * decays, nothing asks to be fed, nothing punishes the person for leaving.
 *
 * Randomness is passed in, so every rule can be tested with a fixed sequence.
 */

export type Random = () => number;

export type Fidget =
    | "sniff-ground"
    | "scratch"
    | "yawn"
    | "look"
    | "shake-off"
    | "ear-flop"
    | "stretch";

export const FIDGETS: readonly Fidget[] = [
    "sniff-ground",
    "scratch",
    "yawn",
    "look",
    "shake-off",
    "ear-flop",
    "stretch",
];

const WEIGHTS: Readonly<Record<Fidget, number>> = {
    "sniff-ground": 3,
    scratch: 2,
    yawn: 1,
    look: 3,
    "shake-off": 1,
    "ear-flop": 1,
    stretch: 1,
};

export const FIDGET_MS: Readonly<Record<Fidget, number>> = {
    "sniff-ground": 2600,
    scratch: 1900,
    yawn: 1700,
    look: 2300,
    "shake-off": 900,
    "ear-flop": 2300,
    stretch: 1400,
};

/** Only a resting dog fidgets. On a scent, nothing distracts a bloodhound. */
export const canFidget = (pose: Pose): boolean => pose === "rest";

/** On a scent he never settles; everywhere else he does, given quiet. */
export const canSettle = (pose: Pose): boolean =>
    pose !== "sniff-air" &&
    pose !== "sniff-trail" &&
    pose !== "point" &&
    pose !== "walk-past" &&
    pose !== "notice";

const between = (random: Random, [min, max]: readonly [number, number]) =>
    min + random() * (max - min);

/** A weighted pick, never the same habit twice in a row. */
export const nextFidget = (
    random: Random,
    context: {
        readonly last: Fidget | null;
        readonly night: boolean;
        readonly favourite?: Fidget;
    }
): Fidget => {
    const options = FIDGETS.filter((fidget) => fidget !== context.last);
    const weightOf = (fidget: Fidget) =>
        WEIGHTS[fidget] *
        (context.night && fidget === "yawn" ? 4 : 1) *
        (context.night && fidget === "stretch" ? 0.5 : 1) *
        (fidget === context.favourite ? 2 : 1);
    const total = options.reduce((sum, fidget) => sum + weightOf(fidget), 0);
    let roll = random() * total;
    for (const fidget of options) {
        roll -= weightOf(fidget);
        if (roll < 0) return fidget;
    }
    return options[options.length - 1];
};

export const fidgetGapMs = (
    random: Random,
    night: boolean,
    settled = false
): number =>
    between(random, settled ? FIDGET_GAP_SETTLED_MS : FIDGET_GAP_MS) *
    (night ? 1.4 : 1);

/** No habit takes exactly as long twice. */
export const fidgetLengthMs = (random: Random, fidget: Fidget): number =>
    FIDGET_MS[fidget] * (0.85 + random() * 0.3);

export const blinkGapMs = (
    random: Random,
    night: boolean,
    settled = false
): number =>
    between(random, BLINK_GAP_MS) * (night ? 1.6 : 1) * (settled ? 2 : 1);

/** About one blink in seven comes with a second right after it. */
export const isDoubleBlink = (random: Random): boolean => random() < 0.15;

/** 22:00 to 06:00 local: he's drowsy. */
export const isNight = (date: Date): boolean => {
    const hour = date.getHours();
    return hour >= 22 || hour < 6;
};

/** A wag when the person comes back after hours away; nothing for a short break. */
export const greetingFor = (awayMs: number): "wag" | null =>
    awayMs >= GREET_AFTER_MS ? "wag" : null;

export const vitalsOf = (
    pose: Pose,
    state: {
        readonly night: boolean;
        readonly panting: boolean;
        readonly petted: boolean;
    }
): Vitals => {
    let vitals = VITALS[pose];
    if (state.panting) {
        vitals = {
            ...vitals,
            breathsPerMinute: 90,
            tail: {degrees: 14, hz: 4},
        };
    }
    if (state.petted) {
        vitals = {
            ...vitals,
            breathsPerMinute: 20,
            lidOpen: 0.12,
            tail: {
                degrees: Math.max(vitals.tail.degrees, 6) * 2.4,
                hz: Math.max(vitals.tail.hz, 1) * 3,
            },
        };
    }
    if (state.night) {
        vitals = {
            ...vitals,
            breathsPerMinute: vitals.breathsPerMinute * 0.8,
            lidOpen: Math.min(vitals.lidOpen, 0.55),
        };
    }
    return vitals;
};

/** A small, fast, seedable generator (mulberry32), so quirks stay the same for one install. */
export const seededRandom = (seed: number): Random => {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

export type Quirks = {
    /** Degrees one ear hangs off true at rest. */
    readonly earRest: number;
    /** How big his wags are compared with the next dog's. */
    readonly wagScale: number;
    /** The habit he falls back on most. */
    readonly favourite: Fidget;
};

export const quirksOf = (seed: number): Quirks => {
    const random = seededRandom(seed);
    return {
        earRest: (random() - 0.5) * 8,
        wagScale: 0.8 + random() * 0.4,
        favourite: FIDGETS[Math.floor(random() * FIDGETS.length)],
    };
};
