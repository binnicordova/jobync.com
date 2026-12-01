import type {CueKind, Pose} from "./pose";

/** One constant, so the name can change in one line. */
export const PUP_NAME = "Aroo";

/** How long each cue holds before he goes back to what he was watching. */
export const HOLDS: Readonly<Record<CueKind, number>> = {
    beg: 2400,
    bay: 1400,
    wag: 1200,
    growl: 1800,
    // The page dwells on the marked sentence this long; he points as long.
    point: 1600,
    shake: 1000,
    fetch: 2600,
    "walk-past": 1600,
    notice: 1200,
};

/** A bay only means something if it is rare: within this, another send wags. */
export const BAY_COOLDOWN_MS = 20_000;

/** He pants for a while after baying. */
export const PANT_MS = 6000;

/** Coming back after this long gets a greeting. */
export const GREET_AFTER_MS = 4 * 60 * 60 * 1000;

export type Vitals = {
    readonly breathsPerMinute: number;
    /** 1 is wide open, 0 is shut. */
    readonly lidOpen: number;
    readonly tail: {readonly degrees: number; readonly hz: number};
    readonly noseTwitch: boolean;
};

export const VITALS: Readonly<Record<Pose, Vitals>> = {
    rest: {
        breathsPerMinute: 24,
        lidOpen: 1,
        tail: {degrees: 6, hz: 0.9},
        noseTwitch: false,
    },
    sleep: {
        breathsPerMinute: 14,
        lidOpen: 0.04,
        tail: {degrees: 0, hz: 0},
        noseTwitch: false,
    },
    "sniff-air": {
        breathsPerMinute: 34,
        lidOpen: 1,
        tail: {degrees: 8, hz: 1.4},
        noseTwitch: true,
    },
    "sniff-trail": {
        breathsPerMinute: 34,
        lidOpen: 0.9,
        tail: {degrees: 8, hz: 1.4},
        noseTwitch: true,
    },
    // He holds his breath on a point; only the nose quivers.
    point: {
        breathsPerMinute: 16,
        lidOpen: 1,
        tail: {degrees: 0, hz: 0},
        noseTwitch: true,
    },
    beg: {
        breathsPerMinute: 26,
        lidOpen: 1,
        tail: {degrees: 4, hz: 1.2},
        noseTwitch: false,
    },
    bay: {
        breathsPerMinute: 30,
        lidOpen: 0.6,
        tail: {degrees: 14, hz: 3},
        noseTwitch: false,
    },
    wag: {
        breathsPerMinute: 28,
        lidOpen: 1,
        tail: {degrees: 16, hz: 4},
        noseTwitch: false,
    },
    growl: {
        breathsPerMinute: 30,
        lidOpen: 0.7,
        tail: {degrees: 0, hz: 0},
        noseTwitch: false,
    },
    shake: {
        breathsPerMinute: 28,
        lidOpen: 0.7,
        tail: {degrees: 0, hz: 0},
        noseTwitch: false,
    },
    fetch: {
        breathsPerMinute: 26,
        lidOpen: 1,
        tail: {degrees: 14, hz: 3.5},
        noseTwitch: false,
    },
    "walk-past": {
        breathsPerMinute: 30,
        lidOpen: 0.9,
        tail: {degrees: 6, hz: 1.2},
        noseTwitch: true,
    },
    notice: {
        breathsPerMinute: 30,
        lidOpen: 1,
        tail: {degrees: 8, hz: 1.6},
        noseTwitch: true,
    },
};

/**
 * The opening's beats, each long enough to see the pose land and its number
 * count up. The longest replay (read, found, sent) stays under 2.3 s, and a
 * tap skips it.
 */
export const OPENING_BEATS = {
    read: 700,
    found: 650,
    sent: 900,
    greet: 650,
} as const;

/** Between fidgets while resting, before jitter. */
export const FIDGET_GAP_MS: readonly [number, number] = [4000, 10_000];

/**
 * With nothing new for this long, he settles: breath and wag ease to still,
 * habits grow rare. A real dog does; it also lets the screen go idle, which
 * saves battery and lets Android's UI tools read the screen.
 */
export const SETTLE_AFTER_MS = 20_000;

/** Between fidgets once settled. */
export const FIDGET_GAP_SETTLED_MS: readonly [number, number] = [
    15_000, 40_000,
];

/** Between blinks, before night slows them. */
export const BLINK_GAP_MS: readonly [number, number] = [2000, 7000];
