import {useAtom} from "jotai";
import {useCallback, useState} from "react";
import {useAppPresence} from "@/hooks/useAppPresence";
import {AUTOPILOT_SETTINGS} from "@/hooks/useAutopilot";
import {codeAccessAskedAtom} from "@/stores/autopilotStore";
import {VerificationCodes} from "../../modules/verification-codes";

/**
 * Android's notification access for Jobync's code reader. Some employers
 * email a code after Send; with this access the reader finds it in the
 * email's notification and the application finishes without the person.
 * Read again whenever the person comes back from Settings.
 */
export const useCodeAccess = () => {
    const supported =
        Boolean(VerificationCodes) && AUTOPILOT_SETTINGS.canSubmit;
    const read = () => Boolean(VerificationCodes?.hasAccess());
    const [on, setOn] = useState(read);
    const [asked, setAsked] = useAtom(codeAccessAskedAtom);
    useAppPresence(() => setOn(read()));

    /** Opens Android's notification access screen; the person decides there. */
    const allow = useCallback(() => {
        setAsked(true);
        VerificationCodes?.openAccessSettings();
    }, [setAsked]);
    const later = useCallback(() => setAsked(true), [setAsked]);

    return {supported, on, asked, allow, later};
};
