import {PUP_BOX} from "@/components/Pup/pupTimelines";
import {SPLASH} from "@/constants/splash";

/**
 * The home screen has three places, and Aroo is in each of them:
 *
 * - den: nothing running. He is the screen; under him, the one thing that
 *   needs the person and what he brought back.
 * - trail: a search is running. The live page shows above (you still watch
 *   every step) and he walks the edge under it as the postings get handled.
 * - page: the person opened a page. It fills the screen and he waits in the
 *   corner; a tap brings them home.
 *
 * One Aroo moves between them, so he never pops in and out of view.
 */
export type Stage = "den" | "trail" | "page";

/** A running search owns the browser, so it wins over a page the person opened. */
export const stageOf = (state: {
    readonly busy: boolean;
    readonly browsing: boolean;
}): Stage => (state.busy ? "trail" : state.browsing ? "page" : "den");

/** He is drawn once at this height and scaled to each place, so he moves instead of redrawing. */
export const PUP_BASE = 180;

const RATIO = PUP_BOX.width / PUP_BOX.height;
const GUTTER = 16;
/** Height of the den's top row (notice and the two quiet buttons). */
export const DEN_BAR = 52;
const DEN_ABOVE = 12;
const DEN_BELOW = 8;
const TRAIL_HEIGHT = 92;
const PAGE_HEIGHT = 58;
/** His paws overlap the edge he stands on by this much. */
const FEET = 4;

export type Frame = {
    readonly width: number;
    readonly height: number;
    /** Safe-area insets. */
    readonly top: number;
    readonly bottom: number;
};

export type Placement = {
    /** Top-left corner on screen, and the scale of the PUP_BASE drawing. */
    readonly x: number;
    readonly y: number;
    readonly scale: number;
};

const clamp = (value: number, min: number, max: number) =>
    Math.min(max, Math.max(min, value));

/** How tall he stands in the den: a quarter of the screen, never wider than it. */
export const denHeight = (frame: Frame): number =>
    Math.min(
        clamp(frame.height * 0.24, 112, PUP_BASE),
        (frame.width - GUTTER * 3) / RATIO
    );

/** The room the den keeps for him under its top row. */
export const denSlot = (frame: Frame): number =>
    DEN_ABOVE + denHeight(frame) + DEN_BELOW;

export const placementOf = (
    stage: Stage,
    frame: Frame,
    where: {
        /** Top of the trail sheet once laid out. */
        readonly sheetTop: number | null;
        /** 0 to 1: how far along the run's postings he is. */
        readonly travel: number;
    }
): Placement => {
    switch (stage) {
        case "den": {
            const height = denHeight(frame);
            return {
                x: (frame.width - height * RATIO) / 2,
                y: frame.top + DEN_BAR + DEN_ABOVE,
                scale: height / PUP_BASE,
            };
        }
        case "trail": {
            const width = TRAIL_HEIGHT * RATIO;
            const span = Math.max(0, frame.width - GUTTER * 2 - width);
            const ground = where.sheetTop ?? frame.height * 0.62;
            return {
                x: GUTTER + span * clamp(where.travel, 0, 1),
                y: ground - TRAIL_HEIGHT + FEET,
                scale: TRAIL_HEIGHT / PUP_BASE,
            };
        }
        case "page":
            return {
                x: frame.width - PAGE_HEIGHT * RATIO - GUTTER / 2,
                y: frame.height - frame.bottom - PAGE_HEIGHT - GUTTER / 2,
                scale: PAGE_HEIGHT / PUP_BASE,
            };
    }
};

/**
 * Where the launch screen left him: centred, as wide as the launch image
 * draws him. The opening starts here so the hand-off shows no jump.
 */
export const openingPlacement = (frame: Frame): Placement => {
    const width = SPLASH.pupWidth;
    const height = width / RATIO;
    return {
        x: (frame.width - width) / 2,
        y: (frame.height - height) / 2,
        scale: height / PUP_BASE,
    };
};

/** Where the page's own button sits: left of him in the corner. */
export const besidePup = (frame: Frame) => ({
    right: GUTTER / 2 + PAGE_HEIGHT * RATIO + GUTTER / 2,
    bottom: frame.bottom + GUTTER / 2 + 6,
});
