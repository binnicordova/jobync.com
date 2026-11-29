import type {InferenceSource} from "./InferenceSource";

export type AiErrorReason =
    /** The model can't run here (no model, Expo Go, unsupported device). */
    | "unavailable"
    /** The prompt is larger than the model's context window. */
    | "context-exceeded"
    /** The model answered, but not in the requested shape. */
    | "invalid-response"
    /** The model declined (safety guardrails). */
    | "refused"
    | "rate-limited"
    | "aborted"
    | "not-configured"
    | "failed";

export class AiError extends Error {
    readonly reason: AiErrorReason;
    readonly source: InferenceSource | null;

    constructor(
        reason: AiErrorReason,
        message: string,
        options: {source?: InferenceSource; cause?: unknown} = {}
    ) {
        super(message, {cause: options.cause});
        this.name = "AiError";
        this.reason = reason;
        this.source = options.source ?? null;
    }

    /**
     * Whether the cloud should be tried after an on-device failure.
     * Abort is the user's decision, so it never falls back.
     */
    get isRecoverableByFallback(): boolean {
        return this.reason !== "aborted";
    }
}
