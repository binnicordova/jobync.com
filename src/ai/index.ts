/**
 * Composition root and public surface of the hybrid AI layer.
 *
 * Metro picks the platform file for the on-device model, so callers never
 * branch on Platform:
 * - web: Firebase AI Logic hybrid with Gemini Nano in Chrome
 * - android: Firebase AI Logic hybrid with Gemini Nano (local Expo module)
 * - ios: Firebase AI Logic hybrid with Apple Foundation Models (local Expo module)
 */
import {
    HybridInferenceService,
    type InferenceObserver,
} from "./application/HybridInferenceService";
import {createCloudModel} from "./infrastructure/createCloudModel";
import {createOnDeviceModel} from "./infrastructure/createOnDeviceModel";

const logInference: InferenceObserver = (event) => {
    if (!__DEV__) return;
    console.log(
        `[AI] ${event.task} → ${event.attempted} ${event.outcome} (${event.latencyMs}ms): ${event.detail}`
    );
};

export const hybridInference = new HybridInferenceService({
    onDevice: createOnDeviceModel(),
    cloud: createCloudModel(),
    observer: logInference,
});

export type {InferenceEvent} from "./application/HybridInferenceService";
export {HybridInferenceService} from "./application/HybridInferenceService";
export {AiError} from "./domain/errors";
export type {Generation} from "./domain/Generation";
export type {InferenceSource} from "./domain/InferenceSource";
export {INFERENCE_SOURCE_LABEL} from "./domain/InferenceSource";
export type {ObjectJsonSchema} from "./domain/JsonSchema";
export type {ModelReadiness} from "./domain/LanguageModelPort";
export type {InferenceRequest, Prompt} from "./domain/Prompt";
