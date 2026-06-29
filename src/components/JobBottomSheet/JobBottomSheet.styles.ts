import {StyleSheet} from "react-native";
import {FONT_FAMILY} from "@/theme/fonts";
import {SPACING} from "@/theme/spacing";

export const styles = StyleSheet.create({
    // ── Overlay & sheet shell ────────────────────────────────────────────────
    overlay: {
        flex: 1,
        justifyContent: "flex-end",
        backgroundColor: "rgba(0,0,0,0.40)",
    },
    sheet: {
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        paddingBottom: SPACING[8], // overridden dynamically for safe-area
        maxHeight: "88%",
    },
    handle: {
        width: 36,
        height: 4,
        borderRadius: 2,
        backgroundColor: "#D1D5DB",
        alignSelf: "center",
        marginTop: SPACING[3],
        marginBottom: SPACING[2],
    },
    scrollContent: {
        paddingHorizontal: SPACING[5],
        paddingBottom: SPACING[4],
    },

    // ── Header row ───────────────────────────────────────────────────────────
    headerRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: SPACING[4],
    },
    headerLeft: {
        flex: 1,
        marginRight: SPACING[3],
    },
    detectedLabel: {
        fontSize: 11,
        fontFamily: FONT_FAMILY.LATO_BOLD,
        letterSpacing: 0.8,
        marginBottom: SPACING[1],
    },
    companyName: {
        fontSize: 20,
        fontFamily: FONT_FAMILY.LATO_BOLD,
        marginBottom: 2,
    },
    jobTitle: {
        fontSize: 14,
        fontFamily: FONT_FAMILY.LATO_REGULAR,
    },

    // ── Match ring ───────────────────────────────────────────────────────────
    matchRingContainer: {
        alignItems: "center",
        justifyContent: "center",
        width: 72,
        height: 72,
    },
    matchRingText: {
        position: "absolute",
        alignItems: "center",
        justifyContent: "center",
    },
    matchPercentage: {
        fontSize: 16,
        fontFamily: FONT_FAMILY.LATO_BOLD,
        textAlign: "center",
        lineHeight: 18,
    },
    matchLabel: {
        fontSize: 9,
        fontFamily: FONT_FAMILY.LATO_BOLD,
        letterSpacing: 0.5,
        textAlign: "center",
    },

    // ── ATS row ──────────────────────────────────────────────────────────────
    atsRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginBottom: SPACING[2],
    },
    atsColumn: {
        flex: 1,
    },
    atsSectionLabel: {
        fontSize: 10,
        fontFamily: FONT_FAMILY.LATO_BOLD,
        letterSpacing: 0.6,
        marginBottom: SPACING[1],
    },
    atsValueRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING[1],
    },
    atsDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    atsValue: {
        fontSize: 13,
        fontFamily: FONT_FAMILY.LATO_BOLD,
    },
    missingChipsRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: SPACING[1],
    },
    missingChip: {
        paddingHorizontal: SPACING[2],
        paddingVertical: 3,
        borderRadius: 6,
        borderWidth: 1,
    },
    missingChipText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY.LATO_BOLD,
    },

    // ── Divider ──────────────────────────────────────────────────────────────
    divider: {
        height: 1,
        marginVertical: SPACING[3],
    },

    // ── Section heading ──────────────────────────────────────────────────────
    sectionHeading: {
        fontSize: 10,
        fontFamily: FONT_FAMILY.LATO_BOLD,
        letterSpacing: 0.6,
        marginBottom: SPACING[2],
    },

    // ── Summary ──────────────────────────────────────────────────────────────
    summary: {
        fontSize: 13,
        fontFamily: FONT_FAMILY.LATO_REGULAR,
        lineHeight: 20,
        marginBottom: SPACING[3],
    },

    // ── Skill chips ──────────────────────────────────────────────────────────
    chipsWrap: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: SPACING[1],
        marginBottom: SPACING[3],
    },

    // ── Suggestion items ─────────────────────────────────────────────────────
    suggestionItem: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: SPACING[2],
        marginBottom: SPACING[2],
    },
    suggestionBullet: {
        width: 6,
        height: 6,
        borderRadius: 3,
        marginTop: 6,
    },
    suggestionText: {
        flex: 1,
        fontSize: 13,
        fontFamily: FONT_FAMILY.LATO_REGULAR,
        lineHeight: 20,
    },

    // ── Ready CTA ────────────────────────────────────────────────────────────
    ctaSection: {
        marginTop: SPACING[4],
        paddingTop: SPACING[4],
        borderTopWidth: 1,
    },
    readyLabel: {
        fontSize: 11,
        fontFamily: FONT_FAMILY.LATO_BOLD,
        letterSpacing: 0.6,
        textAlign: "center",
        marginBottom: SPACING[2],
    },
    generateButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: SPACING[4],
        borderRadius: 14,
        gap: SPACING[2],
    },
    generateButtonText: {
        fontSize: 15,
        fontFamily: FONT_FAMILY.LATO_BOLD,
        color: "#ffffff",
    },

    // ── Loading state ────────────────────────────────────────────────────────
    loadingContainer: {
        paddingVertical: SPACING[10],
        alignItems: "center",
        gap: SPACING[3],
    },
    loadingText: {
        fontSize: 14,
        fontFamily: FONT_FAMILY.LATO_REGULAR,
    },

    // ── Document list ────────────────────────────────────────────────────────
    readyLabel2: {
        fontSize: 10,
        fontFamily: FONT_FAMILY.LATO_BOLD,
        letterSpacing: 0.6,
        marginBottom: SPACING[3],
    },
    documentItem: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: SPACING[3],
        paddingHorizontal: SPACING[3],
        borderRadius: 12,
        marginBottom: SPACING[2],
        gap: SPACING[3],
    },
    documentIconBox: {
        width: 40,
        height: 40,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
    },
    documentInfo: {
        flex: 1,
    },
    documentName: {
        fontSize: 14,
        fontFamily: FONT_FAMILY.LATO_BOLD,
        marginBottom: 2,
    },
    documentSubtitle: {
        fontSize: 12,
        fontFamily: FONT_FAMILY.LATO_REGULAR,
    },
    documentActions: {
        flexDirection: "row",
        gap: SPACING[2],
    },
    documentActionButton: {
        width: 34,
        height: 34,
        borderRadius: 17,
        alignItems: "center",
        justifyContent: "center",
    },

    // ── Download all ─────────────────────────────────────────────────────────
    downloadAllRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginTop: SPACING[2],
        paddingTop: SPACING[3],
        borderTopWidth: 1,
    },
    downloadAllButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING[1],
    },
    downloadAllText: {
        fontSize: 13,
        fontFamily: FONT_FAMILY.LATO_BOLD,
    },
    downloadAllActions: {
        flexDirection: "row",
        gap: SPACING[3],
    },
});
