type ThemeType = "light" | "dark";

type ColorScheme = {
    background: string;
    text: string;
    accent: string;
    error: string;
    lightness: string;
    darkness: string;
};

const Colors: Record<ThemeType, ColorScheme> = {
    light: {
        background: "#ffffff",
        text: "#1e1e1e",
        // Apple's system blue.
        accent: "#007aff",
        error: "#d32f2f",
        lightness: "#e0e7ff",
        darkness: "#0f172a",
    },
    dark: {
        background: "#0b1020",
        text: "#f0f0f0",
        accent: "#0a84ff",
        error: "#ef5350",
        lightness: "#1d4ed8",
        darkness: "#93c5fd",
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
 * Apple's label colours: one ink at three strengths, so hierarchy comes from
 * contrast instead of more colours.
 */
export const LABEL = {
    primary: "#000000",
    secondary: "rgba(60, 60, 67, 0.6)",
    tertiary: "rgba(60, 60, 67, 0.3)",
    separator: "rgba(60, 60, 67, 0.18)",
    fill: "rgba(120, 120, 128, 0.12)",
} as const;
