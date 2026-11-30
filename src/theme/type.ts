import type {TextStyle} from "react-native";

/**
 * Apple's text styles at their default size, in the platform's own system
 * font (San Francisco on iOS, Roboto on Android, the system UI font on the
 * web). Hierarchy comes from size and weight together; large text is
 * tracked tighter, small text never goes under 11.
 */
export const TYPE = {
    largeTitle: {
        fontSize: 34,
        lineHeight: 41,
        fontWeight: "700",
        letterSpacing: -0.4,
    },
    title: {
        fontSize: 28,
        lineHeight: 34,
        fontWeight: "700",
        letterSpacing: -0.3,
    },
    title2: {
        fontSize: 22,
        lineHeight: 28,
        fontWeight: "700",
        letterSpacing: -0.2,
    },
    title3: {fontSize: 20, lineHeight: 25, fontWeight: "600"},
    headline: {fontSize: 17, lineHeight: 22, fontWeight: "600"},
    body: {fontSize: 17, lineHeight: 22, fontWeight: "400"},
    callout: {fontSize: 16, lineHeight: 21, fontWeight: "400"},
    subheadline: {fontSize: 15, lineHeight: 20, fontWeight: "400"},
    footnote: {fontSize: 13, lineHeight: 18, fontWeight: "400"},
    caption: {fontSize: 12, lineHeight: 16, fontWeight: "400"},
} as const satisfies Record<string, TextStyle>;
