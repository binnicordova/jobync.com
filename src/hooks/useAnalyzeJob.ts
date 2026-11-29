import {useSetAtom} from "jotai";
import {useCallback} from "react";
import {analyzeJobAtom} from "@/stores/jobAnalysisStore";
import {aiErrorMessage} from "@/utils/aiErrorMessage";
import {notify} from "@/utils/notify";

/** Starts a job-fit analysis and tells the user when it fails. */
export const useAnalyzeJob = () => {
    const runJobAnalysis = useSetAtom(analyzeJobAtom);
    return useCallback(
        (payload: {url: string; extractedContent: string}) => {
            runJobAnalysis(payload).catch((error: unknown) => {
                console.error("Job analysis failed", error);
                notify("Couldn't analyze this posting", aiErrorMessage(error));
            });
        },
        [runJobAnalysis]
    );
};
