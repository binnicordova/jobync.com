import {useEffect, useState} from "react";
import {AccessibilityInfo} from "react-native";

/** Whether VoiceOver or TalkBack is on, kept current while the app runs. */
export const useScreenReader = (): boolean => {
    const [on, setOn] = useState(false);
    useEffect(() => {
        let alive = true;
        AccessibilityInfo.isScreenReaderEnabled()
            .then((value) => alive && setOn(value))
            .catch(() => undefined);
        const subscription = AccessibilityInfo.addEventListener(
            "screenReaderChanged",
            setOn
        );
        return () => {
            alive = false;
            subscription?.remove();
        };
    }, []);
    return on;
};
