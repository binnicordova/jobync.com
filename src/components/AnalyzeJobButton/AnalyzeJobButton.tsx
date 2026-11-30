import {StyleSheet, Text, TouchableOpacity} from "react-native";
import {Icon} from "@/components/Icon/Icon";
import {VERDICT_DISPLAY} from "@/components/verdictDisplay";
import type {JobAnalysis} from "@/models/job";
import {theme} from "@/theme/colors";
import {FONT_FAMILY} from "@/theme/fonts";
import {SHADOW} from "@/theme/shadow";
import {SPACING} from "@/theme/spacing";

type AnalyzeJobButtonProps = {
    onPress: () => void;
    bottom: number;
    /** Beside Hubert in the corner, by default the screen's edge. */
    right?: number;
    disabled?: boolean;
    busy?: boolean;
    /**
     * A verdict from automatic on-device triage. When present the button
     * shows it, and tapping opens the full analysis without a new call.
     */
    verdict?: JobAnalysis | null;
};

/** The floating Analyze button shared by the native browser and the web screen. */
export const AnalyzeJobButton = ({
    onPress,
    bottom,
    right = SPACING[5],
    disabled = false,
    busy = false,
    verdict,
}: AnalyzeJobButtonProps) => {
    const {accent, text} = theme();
    const display = verdict ? VERDICT_DISPLAY[verdict.verdict] : null;
    const label = busy
        ? "Reading…"
        : display && verdict
          ? `${display.short} · ${verdict.matchPercentage}%`
          : "Check this job";
    const background = disabled ? `${text}33` : (display?.color ?? accent);

    return (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={
                display
                    ? `${label}, checked on this device. Open details`
                    : label
            }
            accessibilityState={{disabled, busy}}
            style={[
                styles.fab,
                {backgroundColor: background, bottom, right, ...SHADOW.large},
            ]}
            onPress={onPress}
            disabled={disabled || busy}
            activeOpacity={0.88}
        >
            <Icon
                name={display ? "shield-check-outline" : "auto-fix"}
                size={18}
                color="#ffffff"
            />
            <Text style={styles.label}>{label}</Text>
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    fab: {
        position: "absolute",
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: SPACING[3],
        paddingHorizontal: SPACING[4],
        borderRadius: 28,
        gap: SPACING[2],
    },
    label: {
        color: "#ffffff",
        fontSize: 14,
        fontFamily: FONT_FAMILY.LATO_BOLD,
    },
});
