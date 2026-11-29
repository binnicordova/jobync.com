import {useAtomValue, useSetAtom} from "jotai";
import {useCallback} from "react";
import {canAutoTriage, postingKey} from "@/career/domain/autoTriage";
import type {JobAnalysis} from "@/models/job";
import {autoTriageJobAtom, triageCacheAtom} from "@/stores/jobAnalysisStore";
import {userHasResumeProfileAtom} from "@/stores/user";
import {isOnDeviceReady, useOnDeviceReadiness} from "./useOnDeviceReadiness";

/**
 * Free, private triage while the user browses: when the device's own model is
 * ready, every posting gets a verdict before anyone taps Analyze.
 */
export const useAutoTriage = () => {
    const readiness = useOnDeviceReadiness();
    const hasProfile = useAtomValue(userHasResumeProfileAtom);
    const cache = useAtomValue(triageCacheAtom);
    const runAutoTriage = useSetAtom(autoTriageJobAtom);
    const enabled = isOnDeviceReady(readiness) && hasProfile;

    /** True when a page should be read for automatic triage. */
    const wants = useCallback(
        (url: string) => enabled && !cache[postingKey(url)],
        [enabled, cache]
    );

    const triage = useCallback(
        (url: string, postingText: string) => {
            const allowed = canAutoTriage({
                onDeviceModelReady: isOnDeviceReady(readiness),
                hasProfile,
                postingChars: postingText.trim().length,
                alreadyTriaged: Boolean(cache[postingKey(url)]),
            });
            if (allowed) runAutoTriage({url, extractedContent: postingText});
        },
        [readiness, hasProfile, cache, runAutoTriage]
    );

    const verdictFor = useCallback(
        (url: string): JobAnalysis | null => cache[postingKey(url)] ?? null,
        [cache]
    );

    return {readiness, wants, triage, verdictFor};
};
