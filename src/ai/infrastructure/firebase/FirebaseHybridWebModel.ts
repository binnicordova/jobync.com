import {
    type GenerativeModel,
    GoogleAIBackend,
    getAI,
    getGenerativeModel,
    InferenceMode,
    InferenceSource,
} from "firebase/ai";
import {FIREBASE_AI_CLOUD_MODEL} from "@/constants/env";
import type {Generation} from "../../domain/Generation";
import type {
    GenerateCommand,
    LanguageModelPort,
    ModelReadiness,
} from "../../domain/LanguageModelPort";
import {parseJsonText} from "../../domain/validateSchema";
import {getFirebaseApp} from "./firebaseApp";
import {mapFirebaseError} from "./mapFirebaseError";

type ChromeLanguageModel = {
    availability?: (options?: unknown) => Promise<string>;
    create?: (options?: unknown) => Promise<{destroy?: () => void}>;
};

const chromeLanguageModel = (): ChromeLanguageModel | undefined =>
    (globalThis as {LanguageModel?: ChromeLanguageModel}).LanguageModel;

/**
 * Firebase AI Logic hybrid inference on web: Gemini Nano in Chrome when it is
 * ready, Gemini in the cloud otherwise. Firebase makes the device/cloud
 * decision; the result's `inferenceSource` says which one answered.
 *
 * The instructions go into the prompt text so the on-device and cloud paths
 * see exactly the same request.
 */
export class FirebaseHybridWebModel implements LanguageModelPort {
    readonly preferredSource = "on-device" as const;
    private readonly models = new Map<string, GenerativeModel>();

    async readiness(): Promise<ModelReadiness> {
        const languageModel = chromeLanguageModel();
        if (!languageModel?.availability) {
            return {
                status: "unavailable",
                reason: "this browser has no built-in model (Chrome 139+ desktop needed)",
            };
        }
        try {
            const status = await languageModel.availability();
            if (status === "available")
                return {status: "ready", contextTokens: null};
            if (status === "downloadable") {
                return {status: "preparing", needsUserStart: true};
            }
            if (status === "downloading") return {status: "preparing"};
            return {status: "unavailable", reason: `Chrome model is ${status}`};
        } catch (error) {
            return {status: "unavailable", reason: String(error)};
        }
    }

    /**
     * Chrome downloads Gemini Nano only when a page asks for it during a user
     * gesture. Fire and forget: the current request still uses the cloud.
     */
    prepare(): void {
        const created = chromeLanguageModel()?.create?.();
        created
            ?.then((session) => session.destroy?.())
            .catch((error: unknown) =>
                console.warn("[AI] Chrome model download didn't start", error)
            );
    }

    async generate(command: GenerateCommand): Promise<Generation<unknown>> {
        const startedAt = Date.now();
        try {
            const result = await this.getModel(command).generateContent(
                `${command.prompt.instructions}\n\n${command.prompt.input}`,
                {signal: command.signal}
            );
            const source =
                result.response.inferenceSource === InferenceSource.ON_DEVICE
                    ? "on-device"
                    : "cloud";
            return {
                value: parseJsonText(result.response.text()),
                source,
                model:
                    source === "on-device"
                        ? "gemini-nano"
                        : FIREBASE_AI_CLOUD_MODEL,
                latencyMs: Date.now() - startedAt,
            };
        } catch (error) {
            throw mapFirebaseError(error, "on-device");
        }
    }

    /** One hybrid model per config, since schema and limits are set at creation. */
    private getModel(command: GenerateCommand): GenerativeModel {
        const mode = command.onDeviceOnly
            ? InferenceMode.ONLY_ON_DEVICE
            : InferenceMode.PREFER_ON_DEVICE;
        const key = JSON.stringify([
            mode,
            command.schema,
            command.temperature,
            command.maxOutputTokens,
        ]);
        const cached = this.models.get(key);
        if (cached) return cached;

        const ai = getAI(getFirebaseApp(), {backend: new GoogleAIBackend()});
        const model = getGenerativeModel(ai, {
            mode,
            onDeviceParams: {
                promptOptions: {responseConstraint: command.schema},
            },
            inCloudParams: {
                model: FIREBASE_AI_CLOUD_MODEL,
                generationConfig: {
                    responseMimeType: "application/json",
                    responseJsonSchema: command.schema,
                    temperature: command.temperature,
                    maxOutputTokens: command.maxOutputTokens,
                },
            },
        });
        this.models.set(key, model);
        return model;
    }
}
