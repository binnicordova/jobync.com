import {useEffect, useRef, useState} from "react";
import {AppState, type AppStateStatus} from "react-native";

/**
 * Whether the app is in front, and how long the person was away when they
 * come back. Animations pause in the background; a long absence gets a
 * greeting.
 */
export const useAppPresence = (onReturn?: (awayMs: number) => void) => {
    const [active, setActive] = useState(
        AppState.currentState !== "background"
    );
    const leftAt = useRef<number | null>(null);
    const onReturnRef = useRef(onReturn);
    onReturnRef.current = onReturn;
    useEffect(() => {
        const subscription = AppState.addEventListener(
            "change",
            (state: AppStateStatus) => {
                if (state === "active") {
                    if (leftAt.current !== null) {
                        onReturnRef.current?.(Date.now() - leftAt.current);
                    }
                    leftAt.current = null;
                    setActive(true);
                } else if (state === "background") {
                    leftAt.current = Date.now();
                    setActive(false);
                }
            }
        );
        return () => subscription.remove();
    }, []);
    return active;
};
