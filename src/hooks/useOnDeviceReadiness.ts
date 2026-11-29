import {useEffect, useState} from "react";
import {hybridInference, type ModelReadiness} from "@/ai";

/** "checking" until the first answer; null when the platform has no local model. */
export type OnDeviceStatus = ModelReadiness | null | "checking";

const RECHECK_WHILE_PREPARING_MS = 15_000;

/**
 * Whether this device's own model can answer right now. Rechecks while the
 * model is downloading, so the UI switches to on-device as soon as it's ready.
 */
export const useOnDeviceReadiness = (): OnDeviceStatus => {
    const [status, setStatus] = useState<OnDeviceStatus>("checking");

    useEffect(() => {
        let active = true;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const check = async () => {
            const readiness = await hybridInference.onDeviceReadiness();
            if (!active) return;
            setStatus(readiness);
            if (readiness?.status === "preparing") {
                timer = setTimeout(check, RECHECK_WHILE_PREPARING_MS);
            }
        };
        check();
        return () => {
            active = false;
            if (timer) clearTimeout(timer);
        };
    }, []);

    return status;
};

export const isOnDeviceReady = (status: OnDeviceStatus): boolean =>
    typeof status === "object" && status?.status === "ready";
