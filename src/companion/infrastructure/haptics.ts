import * as Haptics from "expo-haptics";
import type {HapticsPort, Nudge} from "../application/ports";

const run = (nudge: Nudge): Promise<void> => {
    switch (nudge) {
        case "light":
            return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        case "success":
            return Haptics.notificationAsync(
                Haptics.NotificationFeedbackType.Success
            );
        case "warning":
            return Haptics.notificationAsync(
                Haptics.NotificationFeedbackType.Warning
            );
    }
};

export const expoHaptics: HapticsPort = {
    nudge: (nudge) => {
        run(nudge).catch(() => undefined);
    },
};
