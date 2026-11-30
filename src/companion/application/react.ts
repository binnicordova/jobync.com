import {type CueRequest, type CueState, hear} from "../domain/cue";
import type {CueKind} from "../domain/pose";
import type {CompanionPorts, Nudge, Sound} from "./ports";

/** He has three sounds, and each one means something. A wag is silent. */
const VOICE: Partial<Record<CueKind, Sound>> = {
    bay: "bay",
    beg: "whine",
    growl: "growl",
};

const NUDGE: Partial<Record<CueKind, Nudge>> = {
    bay: "success",
    beg: "warning",
    growl: "warning",
    point: "light",
};

/**
 * He hears each request in turn. Only cues he actually shows make a sound or
 * a buzz: a bay turned into a wag by the cooldown stays quiet, and a cue
 * dropped under a stronger one makes nothing at all.
 */
export const react = (
    state: CueState,
    requests: readonly CueRequest[],
    ports: CompanionPorts,
    now: number
): CueState => {
    let next = state;
    for (const request of requests) {
        const heard = hear(next, request, now);
        next = heard.state;
        if (!heard.accepted) continue;
        const sound = VOICE[heard.accepted.kind];
        if (sound && ports.soundOn()) ports.voice.play(sound);
        const nudge = NUDGE[heard.accepted.kind];
        if (nudge) ports.haptics.nudge(nudge);
    }
    return next;
};
