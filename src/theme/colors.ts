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
        accent: "#2563eb",
        error: "#d32f2f",
        lightness: "#e0e7ff",
        darkness: "#0f172a",
    },
    dark: {
        background: "#0b1020",
        text: "#f0f0f0",
        accent: "#60a5fa",
        error: "#ef5350",
        lightness: "#1d4ed8",
        darkness: "#93c5fd",
    },
};

export const theme = (theme?: ThemeType): ColorScheme => {
    return Colors[theme || "light"];
};
