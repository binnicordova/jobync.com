import type {Fidget} from "@/companion/domain/alive";
import type {Pose} from "@/companion/domain/pose";

/**
 * Pose and habit as data: joint angles in degrees, props as 0 or 1. Every
 * layer of the rig is drawn in one 124 × 80 box, so a pivot is a point in
 * that box and the same percentages hold at any size.
 */
export const PUP_BOX = {width: 124, height: 80} as const;

const at = (x: number, y: number) =>
    `${((x / PUP_BOX.width) * 100).toFixed(2)}% ${((y / PUP_BOX.height) * 100).toFixed(2)}%`;

export const PIVOTS = {
    whole: at(30, 72),
    hind: at(37, 57),
    body: at(30, 66),
    breath: at(48, 62),
    tail: at(25, 45),
    fleg: at(64, 56),
    head: at(72, 40),
    jaw: at(88, 42),
    flews: at(96, 42),
    nose: at(110, 31),
    eye: at(89, 29.6),
    ear: at(80, 26),
} as const;

export type Motion = {
    readonly head: number;
    /** Sitting up: the body tips back on the hind legs. */
    readonly body: number;
    readonly fleg: number;
    /** Where the tail rests, before any wag. */
    readonly tail: number;
    readonly jaw: number;
    /** 0 inside the mouth, 1 hanging out. */
    readonly tongue: number;
    /** Sinks lower to sleep. */
    readonly sink: number;
    /** The whole dog: a lean into a hand, a play bow. */
    readonly whole: number;
    /** Eyes slide toward the person, -1 to 1. */
    readonly gaze: number;
    readonly card: number;
    readonly arcs: number;
    readonly scent: number;
    readonly envelope: number;
    readonly hackles: number;
};

export const REST_MOTION: Motion = {
    head: -4,
    body: 0,
    fleg: 0,
    tail: 0,
    jaw: 0,
    tongue: 0,
    sink: 0,
    whole: 0,
    gaze: 0,
    card: 0,
    arcs: 0,
    scent: 0,
    envelope: 0,
    hackles: 0,
};

export const POSE_MOTION: Readonly<Record<Pose, Motion>> = {
    rest: REST_MOTION,
    sleep: {...REST_MOTION, head: 18, tail: 30, sink: 4},
    "sniff-air": {...REST_MOTION, head: -14, scent: 1},
    "sniff-trail": {...REST_MOTION, head: 24, scent: 1},
    // Frozen, nose aimed at the page, tail straight, a paw lifted.
    point: {...REST_MOTION, head: -8, tail: 34, fleg: -58, scent: 1},
    // Sits up, paws raised, the question in his mouth.
    beg: {...REST_MOTION, head: -10, body: -24, fleg: -70, card: 1},
    bay: {...REST_MOTION, head: -40, jaw: 20, arcs: 1},
    wag: {...REST_MOTION, head: -6},
    growl: {...REST_MOTION, head: 12, tail: 40, jaw: 4, hackles: 1},
    shake: REST_MOTION,
    fetch: {...REST_MOTION, head: -6, body: -16, envelope: 1},
    "walk-past": {...REST_MOTION, head: 10},
    notice: {...REST_MOTION, head: -18, scent: 1},
};

export type Wag = {readonly degrees: number; readonly hz: number};

export type FidgetMotion = Partial<Motion> & {
    readonly lid?: number;
    readonly wag?: Wag;
    readonly noseTwitch?: boolean;
    readonly scratch?: boolean;
    readonly shake?: boolean;
    readonly earFlop?: boolean;
};

export const FIDGET_MOTION: Readonly<Record<Fidget, FidgetMotion>> = {
    "sniff-ground": {head: 24, scent: 1, noseTwitch: true},
    scratch: {head: 13, lid: 0.35, scratch: true, wag: {degrees: 3, hz: 0.9}},
    yawn: {head: -14, jaw: 26, tongue: 0.6, lid: 0.1},
    look: {head: -9, gaze: 0.9, wag: {degrees: 10, hz: 1.6}},
    "shake-off": {shake: true},
    "ear-flop": {earFlop: true},
    stretch: {whole: 10, wag: {degrees: 16, hz: 4.5}},
};

/** A tap: a curious head tilt. Three quick taps: a play bow. */
export const REACTION_MOTION = {
    tilt: {headBy: -15},
    bow: {whole: 10, wag: {degrees: 16, hz: 4.5}},
} as const;

/** Mouth open and tongue out while he gets his breath back after a bay. */
export const PANT_MOTION = {jaw: 10, tongue: 1} as const;

/** Leaning into the hand that strokes him. */
export const PETTED_MOTION = {whole: -3, head: -1} as const;

/** How the joints move toward a pose: the head snaps, loose skin lags. */
export const SPRINGS = {
    head: {stiffness: 160, damping: 16, mass: 1},
    // Ears and flews are loose skin: a softer spring chasing the head, so
    // they swing past it and settle after every move.
    earLag: {stiffness: 60, damping: 5, mass: 1},
    flewsLag: {stiffness: 110, damping: 7, mass: 1},
    joint: {stiffness: 120, damping: 14, mass: 1},
} as const;

/** How far the loose skin swings for each degree the head leaves it behind. */
export const SKIN_FOLLOW = {ear: 1.4, flews: 0.8, earOnShake: -1.6} as const;
