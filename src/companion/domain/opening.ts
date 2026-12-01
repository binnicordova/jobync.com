import type {Pose} from "./pose";
import type {Trail} from "./story";
import {GREET_AFTER_MS, OPENING_BEATS} from "./tuning";

/**
 * The opening: what Aroo does between the launch screen and his den.
 *
 * It is not a show. Each beat replays something that really happened while
 * the person wasn't looking (the last trail, told once), or it is the
 * greeting he already gives after hours away. With nothing new, there are no
 * beats and he goes straight to his den. A replayed bay still means an
 * employer confirmed the application: it only comes from the trail's sends.
 */

/** Which of the den's three numbers a beat adds up. */
export type TallyLabel = "Read" | "Found" | "Sent";

export type Tally = {
    readonly label: TallyLabel;
    readonly from: number;
    readonly to: number;
};

export type Beat = {
    readonly pose: Pose;
    readonly ms: number;
    readonly tally?: Tally;
};

export type OpeningInput = {
    /** His latest trail, as stored. */
    readonly trail: Trail | null;
    /** The end of the last trail the person has already seen. */
    readonly toldUntil: number;
    /** When the app last opened; 0 the very first time. */
    readonly lastOpenedAt: number;
    /** The week's applications sent, as the den counts them. */
    readonly sentThisWeek: number;
    /** Reduce Motion or a screen reader: no beats at all. */
    readonly still: boolean;
    readonly now: number;
};

/** A trail he came home from that the person hasn't seen told. */
export const isUntold = (trail: Trail | null, toldUntil: number): boolean =>
    trail?.endedAt != null && trail.endedAt > toldUntil;

const replay = (trail: Trail, sentThisWeek: number): Beat[] => {
    const beats: Beat[] = [];
    if (trail.read > 0) {
        beats.push({
            pose: "sniff-trail",
            ms: OPENING_BEATS.read,
            tally: {label: "Read", from: 0, to: trail.read},
        });
    }
    if (trail.pointed.length > 0) {
        beats.push({
            pose: "point",
            ms: OPENING_BEATS.found,
            tally: {label: "Found", from: 0, to: trail.pointed.length},
        });
    }
    if (trail.sent.length > 0) {
        // The den counts the week; this trail's sends are the last of them.
        const to = Math.max(sentThisWeek, trail.sent.length);
        beats.push({
            pose: "bay",
            ms: OPENING_BEATS.sent,
            tally: {label: "Sent", from: to - trail.sent.length, to},
        });
    }
    return beats;
};

export const openingOf = (input: OpeningInput): readonly Beat[] => {
    if (input.still) return [];
    if (input.trail && isUntold(input.trail, input.toldUntil)) {
        const beats = replay(input.trail, input.sentThisWeek);
        if (beats.length > 0) return beats;
    }
    const away = input.now - input.lastOpenedAt;
    if (input.lastOpenedAt === 0 || away >= GREET_AFTER_MS) {
        return [{pose: "wag", ms: OPENING_BEATS.greet}];
    }
    return [];
};

/** How long the opening holds before he walks to his den. */
export const openingLength = (beats: readonly Beat[]): number =>
    beats.reduce((total, beat) => total + beat.ms, 0);

/** Where a tally stands partway through its beat, eased so it settles. */
export const tallyAt = (tally: Tally, progress: number): number => {
    const t = Math.min(1, Math.max(0, progress));
    const eased = 1 - (1 - t) ** 3;
    return Math.round(tally.from + (tally.to - tally.from) * eased);
};
