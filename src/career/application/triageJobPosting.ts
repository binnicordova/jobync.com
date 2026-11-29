import {type HybridInferenceService, hybridInference} from "@/ai";
import type {JobAnalysis} from "@/models/job";
import {JOB_FIT_SCHEMA, toJobAnalysis} from "../domain/jobFit";
import {buildJobFitPrompts, type JobFitInput} from "../prompts/jobFitPrompts";

export type TriageTrigger =
    /** The user tapped Analyze: device first, cloud when needed. */
    | "on-request"
    /** The app checked a page on its own: device only, never the cloud. */
    | "automatic";

/**
 * Use case: should I apply to this posting?
 *
 * Runs on the device whenever it can. That is free and private, so Jobync can
 * check every posting you open, not only the ones you pay to analyze. Long
 * postings, or phones without a local model, use Gemini in the cloud, but
 * only when the user asked.
 */
export const triageJobPosting = async (
    input: JobFitInput,
    trigger: TriageTrigger = "on-request",
    ai: HybridInferenceService = hybridInference
): Promise<JobAnalysis> => {
    const prompts = buildJobFitPrompts(input);
    const generation = await ai.run(
        {
            task: "job-triage",
            schema: JOB_FIT_SCHEMA,
            cloud: prompts.cloud,
            onDevice: prompts.onDevice,
            temperature: 0.2,
            maxOutputTokens: 900,
            routing: trigger === "automatic" ? "on-device-only" : "hybrid",
        },
        (value) => value as Record<string, unknown>
    );
    return toJobAnalysis(generation, input.jobText);
};
