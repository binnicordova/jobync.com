import {StyleSheet} from "react-native";
import {SPACING} from "@/theme/spacing";
import {TYPE} from "@/theme/type";

export const styles = StyleSheet.create({
    screen: {
        flex: 1,
        paddingHorizontal: SPACING[6],
        justifyContent: "space-between",
    },
    scene: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: SPACING[2],
    },
    title: {...TYPE.largeTitle, textAlign: "center", marginTop: SPACING[6]},
    description: {...TYPE.body, textAlign: "center"},
    actions: {gap: SPACING[1]},
});
