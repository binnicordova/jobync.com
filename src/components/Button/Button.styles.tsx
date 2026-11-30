import {StyleSheet} from "react-native";
import {SPACING} from "@/theme/spacing";
import {TYPE} from "@/theme/type";

export const styles = StyleSheet.create({
    filled: {
        alignSelf: "stretch",
        minHeight: 50,
        borderRadius: 14,
        paddingHorizontal: SPACING[5],
        alignItems: "center",
        justifyContent: "center",
    },
    plain: {
        minHeight: 44,
        paddingHorizontal: SPACING[3],
        alignItems: "center",
        justifyContent: "center",
    },
    filledText: {...TYPE.headline, color: "#ffffff"},
    plainText: TYPE.body,
    pressed: {opacity: 0.7, transform: [{scale: 0.97}]},
    disabled: {opacity: 0.35},
});
