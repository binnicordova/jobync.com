type ThemeType = "light" | "dark";

type ColorScheme = {
    background: string;
    text: string;
    accent: string;
    error: string;
    lightness: string;
    darkness: string;
};

/**
 * Aroo's own colours, each with one job, so a colour on screen always means
 * the same thing:
 *
 * - ink: the near-black of his nose, for text at three strengths (LABEL).
 * - tint: the liver brown of his ear, for what you can press or choose.
 *   White on it reads at 8.6:1, and it stays far darker than the error red,
 *   so the one thing to do never looks like Stop.
 * - evidence: the yellow the page marks a posting's words with, and his
 *   scent. The app icon's field is the same yellow.
 * - green only for Sent, red only for failures and stopping
 *   (situationDisplay.ts).
 */
const INK = "#2a1510";
export const TINT = "#7a3a1f";

const Colors: Record<ThemeType, ColorScheme> = {
    light: {
        background: "#ffffff",
        text: INK,
        accent: TINT,
        error: "#d32f2f",
        // His coat at a whisper: tracks and quiet fills behind the tint.
        lightness: "#f5ebe5",
        darkness: INK,
    },
    // Unused while the app keeps one light palette; kept in the same family.
    dark: {
        background: "#1a110e",
        text: "#f5ebe5",
        accent: "#d08a62",
        error: "#ef5350",
        lightness: "#3a2219",
        darkness: "#f5ebe5",
    },
};

export const theme = (theme?: ThemeType): ColorScheme => {
    return Colors[theme || "light"];
};

/**
 * The yellow that marks a posting's own words on the live page. The page
 * script and the companion's scent share it: what he smells is what the page
 * marks.
 */
export const evidenceHighlight = (alpha: number) =>
    `rgba(255, 196, 0, ${alpha})`;

/**
 * Apple's label colours, in his nose's ink instead of grey-blue: one ink at
 * three strengths, so hierarchy comes from contrast instead of more colours.
 */
export const LABEL = {
    primary: INK,
    secondary: "rgba(42, 21, 16, 0.62)",
    tertiary: "rgba(42, 21, 16, 0.32)",
    separator: "rgba(42, 21, 16, 0.16)",
    fill: "rgba(122, 58, 31, 0.1)",
} as const;
