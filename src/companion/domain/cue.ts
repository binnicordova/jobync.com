import type {CueKind} from "./pose";
import {BAY_COOLDOWN_MS, HOLDS, PANT_MS} from "./tuning";

export type CueRequest = {
    readonly kind: CueKind;
    /** The posting it is about, in words ("Engineer at Acme"). */
    readonly subject?: string;
    readonly subjectId?: string;
};

export type Cue = CueRequest & {readonly at: number; readonly until: number};

export type CueState = {
    readonly active: Cue | null;
    readonly lastBayAt: number | null;
};

export const NO_CUES: CueState = {active: null, lastBayAt: null};

/** A stronger cue isn't interrupted by a weaker one while it holds. */
export const CUE_RANK: Readonly<Record<CueKind, number>> = {
    beg: 8,
    bay: 7,
    wag: 7,
    growl: 6,
    point: 5,
    shake: 4,
    fetch: 3,
    "walk-past": 2,
    notice: 1,
};

export const current = (state: CueState, now: number): Cue | null =>
    state.active && now < state.active.until ? state.active : null;

/**
 * He hears something. A bay soon after another becomes a wag, so a run that
 * sends five in a row doesn't howl five times. Returns the cue he actually
 * shows, or null when a stronger one is still holding.
 */
export const hear = (
    state: CueState,
    request: CueRequest,
    now: number,
    holds: Readonly<Record<CueKind, number>> = HOLDS
): {readonly state: CueState; readonly accepted: Cue | null} => {
    const kind: CueKind =
        request.kind === "bay" &&
        state.lastBayAt !== null &&
        now - state.lastBayAt < BAY_COOLDOWN_MS
            ? "wag"
            : request.kind;
    const active = current(state, now);
    if (active && CUE_RANK[active.kind] > CUE_RANK[kind]) {
        return {state, accepted: null};
    }
    const cue: Cue = {...request, kind, at: now, until: now + holds[kind]};
    return {
        state: {
            active: cue,
            lastBayAt: kind === "bay" ? now : state.lastBayAt,
        },
        accepted: cue,
    };
};

/** Still out of breath from the last bay. */
export const isPanting = (state: CueState, now: number): boolean =>
    state.lastBayAt !== null &&
    now >= state.lastBayAt + HOLDS.bay &&
    now < state.lastBayAt + HOLDS.bay + PANT_MS;
