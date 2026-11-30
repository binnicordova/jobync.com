import type {InferenceSource} from "./InferenceSource";
import type {ModelReadiness} from "./LanguageModelPort";
import {
    estimateTokens,
    type InferenceRequest,
    type InferenceTask,
} from "./Prompt";

export type TaskProfile = {
    /** Try the device first when the task has an on-device prompt and fits. */
    readonly preferOnDevice: boolean;
    /** Whether the cloud may be used when the device can't serve the task. */
    readonly allowCloudFallback: boolean;
};

/**
 * Why each task runs where it does.
 *
 * - job-triage: runs on every posting the user opens. On the device it is free,
 *   instant, and works offline, which is what makes checking every page affordable.
 * - profile-extraction: the resume is personal data, so keep it on the device when
 *   it fits; long resumes go to the cloud.
 * - document-generation: long context and careful writing, so cloud only.
 * - search-plan: the profile in, a few job titles out; small enough for the
 *   device, and it keeps the resume local.
 * - cover-letter: one page from the profile and one posting fits the device's
 *   window, so the letter is written locally; the tailored resume, which
 *   doesn't fit, stays in document-generation.
 * - form-answer: maps the person's saved answers (visa, salary, consent) onto
 *   a new form's question. Personal data, so the device only: without a
 *   local model the question is asked instead of sent to the cloud.
 * - form-essay: "Why do you want to work here?", written from the profile and
 *   the posting. Device first; nothing personal beyond the resume.
 * - form-fact: questions the resume answers (years of experience, languages,
 *   a skill's level). Device first; the cloud already reads the resume for
 *   tailoring, so it may answer these too. Saved answers are never sent.
 */
export const TASK_PROFILES: Record<InferenceTask, TaskProfile> = {
    "job-triage": {preferOnDevice: true, allowCloudFallback: true},
    "profile-extraction": {preferOnDevice: true, allowCloudFallback: true},
    "document-generation": {preferOnDevice: false, allowCloudFallback: true},
    "search-plan": {preferOnDevice: true, allowCloudFallback: true},
    "cover-letter": {preferOnDevice: true, allowCloudFallback: true},
    "form-answer": {preferOnDevice: true, allowCloudFallback: false},
    "form-essay": {preferOnDevice: true, allowCloudFallback: true},
    "form-fact": {preferOnDevice: true, allowCloudFallback: true},
};

/**
 * Context budget to assume when the provider doesn't report one. Apple
 * Foundation Models and Gemini Nano both sit around 4k tokens.
 */
export const DEFAULT_ON_DEVICE_CONTEXT_TOKENS = 4096;
/** Share of the context window kept free for the model's answer. */
export const OUTPUT_RESERVE_RATIO = 0.35;

export type RouteDecision = {
    readonly route: readonly InferenceSource[];
    /** Human-readable reason, logged and shown in debug UI. */
    readonly reason: string;
};

/**
 * Pure decision: which sources to try, in order. No I/O, so it is unit-tested
 * directly and identical on every platform.
 */
export const decideRoute = (
    request: InferenceRequest,
    onDevice: ModelReadiness | null,
    profiles: Record<InferenceTask, TaskProfile> = TASK_PROFILES
): RouteDecision => {
    const profile = profiles[request.task];
    const onDeviceOnly = request.routing === "on-device-only";
    const cloudRoute: InferenceSource[] =
        profile.allowCloudFallback && !onDeviceOnly ? ["cloud"] : [];

    if (!profile.preferOnDevice || !request.onDevice) {
        return onDeviceOnly
            ? {route: [], reason: `${request.task} has no on-device path`}
            : {route: ["cloud"], reason: `${request.task} runs in the cloud`};
    }
    if (!onDevice) {
        return {
            route: cloudRoute,
            reason: "no on-device model on this platform",
        };
    }
    if (onDevice.status !== "ready") {
        const why =
            onDevice.status === "preparing"
                ? "on-device model is still downloading"
                : `on-device model unavailable: ${onDevice.reason}`;
        return {route: cloudRoute, reason: why};
    }

    const budget = Math.floor(
        (onDevice.contextTokens ?? DEFAULT_ON_DEVICE_CONTEXT_TOKENS) *
            (1 - OUTPUT_RESERVE_RATIO)
    );
    const needed = estimateTokens(request.onDevice);
    if (needed > budget) {
        return {
            route: cloudRoute,
            reason: `prompt (~${needed} tokens) exceeds on-device budget (${budget})`,
        };
    }

    return {
        route: ["on-device", ...cloudRoute],
        reason: "on-device model ready and prompt fits",
    };
};
