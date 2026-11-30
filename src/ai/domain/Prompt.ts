import type {ObjectJsonSchema} from "./JsonSchema";

/** One self-contained instruction + input pair for a single model call. */
export type Prompt = {
    readonly instructions: string;
    readonly input: string;
};

/**
 * Tasks that Jobync asks a model to do. Each one has a routing profile in
 * {@link TASK_PROFILES}; adding a task means deciding where it may run.
 */
export type InferenceTask =
    | "job-triage"
    | "profile-extraction"
    | "document-generation"
    | "search-plan"
    | "cover-letter"
    | "form-answer"
    | "form-essay"
    | "form-fact";

/**
 * A request is a plan, not a single prompt: the cloud gets the full-context
 * prompt, and the device gets a compact one sized for a small context window.
 * Leaving `onDevice` out means the task must run in the cloud.
 */
export type InferenceRequest = {
    readonly task: InferenceTask;
    readonly schema: ObjectJsonSchema;
    readonly cloud: Prompt;
    readonly onDevice?: Prompt;
    readonly maxOutputTokens?: number;
    readonly temperature?: number;
    readonly signal?: AbortSignal;
    /**
     * "on-device-only" forbids the cloud for this call. Used for work the user
     * didn't ask for (automatic triage while browsing): it must cost nothing
     * and send nothing anywhere.
     */
    readonly routing?: "hybrid" | "on-device-only";
};

/** Rough token estimate (~4 chars per token) for budget checks. */
export const estimateTokens = (prompt: Prompt): number =>
    Math.ceil((prompt.instructions.length + prompt.input.length) / 4);
