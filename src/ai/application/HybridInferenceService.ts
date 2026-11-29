import {AiError} from "../domain/errors";
import type {Generation} from "../domain/Generation";
import type {InferenceSource} from "../domain/InferenceSource";
import type {
    LanguageModelPort,
    ModelReadiness,
} from "../domain/LanguageModelPort";
import type {InferenceRequest, InferenceTask} from "../domain/Prompt";
import {
    decideRoute,
    TASK_PROFILES,
    type TaskProfile,
} from "../domain/RoutingPolicy";
import {validateAgainstSchema} from "../domain/validateSchema";

export type InferenceEvent = {
    readonly task: InferenceTask;
    readonly attempted: InferenceSource;
    readonly outcome: "success" | "failed";
    readonly detail: string;
    readonly latencyMs: number;
};

export type InferenceObserver = (event: InferenceEvent) => void;

export type HybridInferenceDeps = {
    /** null when the platform has no on-device model path at all. */
    readonly onDevice: LanguageModelPort | null;
    readonly cloud: LanguageModelPort;
    readonly observer?: InferenceObserver;
    readonly profiles?: Record<InferenceTask, TaskProfile>;
};

const toAiError = (error: unknown, source: InferenceSource): AiError =>
    error instanceof AiError
        ? error
        : new AiError("failed", String(error), {source, cause: error});

/**
 * Application service: routes one request across the device and the cloud.
 *
 * It asks the pure {@link decideRoute} policy for an ordered route, tries each
 * source, validates the answer against the schema, and maps it into a domain
 * value with `parse`. An on-device failure falls through to the cloud; an
 * abort never does.
 */
export class HybridInferenceService {
    private readonly deps: HybridInferenceDeps;

    constructor(deps: HybridInferenceDeps) {
        this.deps = deps;
    }

    async run<T>(
        request: InferenceRequest,
        parse: (value: unknown) => T
    ): Promise<Generation<T>> {
        const readiness = await this.onDeviceReadiness();
        const decision = decideRoute(
            request,
            readiness,
            this.deps.profiles ?? TASK_PROFILES
        );

        if (decision.route.length === 0) {
            throw new AiError("unavailable", decision.reason);
        }

        let lastError: AiError | null = null;

        for (const source of decision.route) {
            const port =
                source === "on-device" ? this.deps.onDevice : this.deps.cloud;
            const prompt =
                source === "on-device" ? request.onDevice : request.cloud;
            if (!port || !prompt) continue;

            const startedAt = Date.now();
            try {
                const generation = await port.generate({
                    prompt,
                    schema: request.schema,
                    maxOutputTokens: request.maxOutputTokens,
                    temperature: request.temperature,
                    signal: request.signal,
                    onDeviceOnly: request.routing === "on-device-only",
                });
                validateAgainstSchema(generation.value, request.schema);
                const value = parse(generation.value);
                this.emit({
                    task: request.task,
                    attempted: source,
                    outcome: "success",
                    detail: `${decision.reason}; answered by ${generation.source}`,
                    latencyMs: generation.latencyMs,
                });
                return {...generation, value};
            } catch (error) {
                lastError = toAiError(error, source);
                this.emit({
                    task: request.task,
                    attempted: source,
                    outcome: "failed",
                    detail: `${lastError.reason}: ${lastError.message}`,
                    latencyMs: Date.now() - startedAt,
                });
                if (!lastError.isRecoverableByFallback) throw lastError;
            }
        }

        throw lastError ?? new AiError("unavailable", decision.reason);
    }

    /** Starts the on-device model download, if the platform needs a nudge. */
    prepareOnDevice(): void {
        this.deps.onDevice?.prepare?.();
    }

    /** Readiness of the on-device model, or null when the platform has none. */
    async onDeviceReadiness(): Promise<ModelReadiness | null> {
        if (!this.deps.onDevice) return null;
        try {
            return await this.deps.onDevice.readiness();
        } catch (error) {
            return {status: "unavailable", reason: String(error)};
        }
    }

    private emit(event: InferenceEvent) {
        this.deps.observer?.(event);
    }
}
