import type {Generation} from "./Generation";
import type {InferenceSource} from "./InferenceSource";
import type {ObjectJsonSchema} from "./JsonSchema";
import type {Prompt} from "./Prompt";

export type ModelReadiness =
    | {readonly status: "ready"; readonly contextTokens: number | null}
    | {
          readonly status: "preparing";
          /**
           * The model can be downloaded but nothing has started it yet; some
           * platforms (Chrome) only start it from a user gesture.
           */
          readonly needsUserStart?: boolean;
      }
    | {readonly status: "unavailable"; readonly reason: string};

export type GenerateCommand = {
    readonly prompt: Prompt;
    readonly schema: ObjectJsonSchema;
    readonly maxOutputTokens?: number;
    readonly temperature?: number;
    readonly signal?: AbortSignal;
    /** The adapter must not fall back to the cloud on its own. */
    readonly onDeviceOnly?: boolean;
};

/**
 * Port every model adapter implements. The application layer depends only on
 * this, so Gemini Nano, Apple Foundation Models, Chrome's built-in model and
 * Gemini in the cloud are interchangeable.
 */
export interface LanguageModelPort {
    /** Where this adapter *prefers* to run; the result reports the truth. */
    readonly preferredSource: InferenceSource;
    readiness(): Promise<ModelReadiness>;
    /**
     * Starts downloading the on-device model. Call it synchronously from a
     * user gesture (a tap); optional for platforms that manage it themselves.
     */
    prepare?(): void;
    /** Must throw {@link AiError} on failure. */
    generate(command: GenerateCommand): Promise<Generation<unknown>>;
}
