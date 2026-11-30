import {useEffect, useState} from "react";
import {AccessibilityInfo} from "react-native";

/** The person's Reduce Motion setting, on iOS, Android and the web. */
export const useReducedMotion = (): boolean => {
    const [reduced, setReduced] = useState(false);
    useEffect(() => {
        let alive = true;
        AccessibilityInfo.isReduceMotionEnabled()
            .then((value) => {
                if (alive) setReduced(value);
            })
            .catch(() => undefined);
        const subscription = AccessibilityInfo.addEventListener(
            "reduceMotionChanged",
            setReduced
        );
        return () => {
            alive = false;
            subscription?.remove();
        };
    }, []);
    return reduced;
};
