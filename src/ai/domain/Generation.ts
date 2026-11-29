import type {InferenceSource} from "./InferenceSource";

/** A validated structured result and where it came from. */
export type Generation<T> = {
    readonly value: T;
    readonly source: InferenceSource;
    /** Provider-reported model id, or null when the provider doesn't say. */
    readonly model: string | null;
    readonly latencyMs: number;
};
