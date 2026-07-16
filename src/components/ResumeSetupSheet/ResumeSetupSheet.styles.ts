import {StyleSheet} from "react-native";
import {FONT_FAMILY} from "@/theme/fonts";
import {SPACING} from "@/theme/spacing";

export const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: "flex-end",
        backgroundColor: "rgba(10, 17, 31, 0.44)",
    },
    sheet: {
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        paddingHorizontal: SPACING[5],
        paddingTop: SPACING[4],
        paddingBottom: SPACING[7],
        minHeight: 340,
    },
    handle: {
        width: 64,
        height: 8,
        borderRadius: 999,
        alignSelf: "center",
        marginBottom: SPACING[6],
    },
    iconContainer: {
        width: 96,
        height: 96,
        borderRadius: 28,
        alignSelf: "center",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: SPACING[5],
    },
    title: {
        textAlign: "center",
        fontSize: 26,
        lineHeight: 32,
        fontFamily: FONT_FAMILY.LATO_BOLD,
        marginBottom: SPACING[3],
    },
    description: {
        textAlign: "center",
        fontSize: 15,
        lineHeight: 26,
        fontFamily: FONT_FAMILY.LATO_REGULAR,
        marginBottom: SPACING[5],
    },
    resumeInput: {
        borderWidth: 1,
        borderRadius: 16,
        minHeight: 180,
        maxHeight: 240,
        paddingHorizontal: SPACING[3],
        paddingVertical: SPACING[3],
        fontSize: 14,
        lineHeight: 20,
        fontFamily: FONT_FAMILY.LATO_REGULAR,
        marginBottom: SPACING[5],
    },
    chooseButton: {
        borderRadius: 18,
        minHeight: 62,
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "row",
        gap: SPACING[2],
    },
    chooseButtonText: {
        color: "#ffffff",
        fontSize: 18,
        fontFamily: FONT_FAMILY.LATO_BOLD,
    },
    loadingContent: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        gap: SPACING[4],
        paddingBottom: SPACING[6],
    },
    loadingText: {
        fontSize: 18,
        fontFamily: FONT_FAMILY.LATO_REGULAR,
        textAlign: "center",
    },
});
