import {evidenceHighlight} from "@/theme/colors";

/**
 * An AKC "red" bloodhound: a rust coat, liver shading where the skin folds,
 * a near-black nose and the red haw under each eye. He sits over any web
 * page, so a thin dark outline keeps him readable on white and on busy pages.
 */
export const PUP_PALETTE = {
    coat: "#a4522c",
    coatShade: "#934826",
    leg: "#8e4524",
    legFar: "#7f3d20",
    saddle: "#6e3119",
    liver: "#7a3a1f",
    nose: "#2a1510",
    haw: "#c4473a",
    mouth: "#4a1a12",
    tongue: "#d9707a",
    paper: "#ffffff",
    ink: "#888780",
    outline: "rgba(42, 21, 16, 0.45)",
    /** What he smells is what the page marks. */
    scent: evidenceHighlight(1),
} as const;
