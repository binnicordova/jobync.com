import {Alert, Platform} from "react-native";

/**
 * Shows a blocking message on every platform. React Native's Alert is a
 * no-op on web, so the browser's own dialog is used there.
 */
export const notify = (title: string, message: string) => {
    if (Platform.OS === "web") {
        globalThis.alert?.(`${title}\n\n${message}`);
        return;
    }
    Alert.alert(title, message);
};
