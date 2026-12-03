import {
    APP_CHECK_DEBUG_TOKEN,
    FIREBASE_AI_CLOUD_MODEL,
    FIREBASE_ANDROID_APP_ID,
    FIREBASE_CONFIG,
} from "@/constants/env";
import {FirebaseHybrid} from "../../../../modules/firebase-hybrid";
import {AiError, type AiErrorReason} from "../../domain/errors";
import type {Generation} from "../../domain/Generation";
import type {InferenceSource} from "../../domain/InferenceSource";
import type {
    GenerateCommand,
    LanguageModelPort,
    ModelReadiness,
} from "../../domain/LanguageModelPort";
import {parseJsonText} from "../../domain/validateSchema";

/**
 * On-device request limit (input + output): about 4,000 tokens for Gemini
 * Nano on Android and 4,096 for Apple Foundation Models.
 */
const ON_DEVICE_CONTEXT_TOKENS = 4000;

const REASON_BY_CODE: Record<string, AiErrorReason> = {
    ERR_ON_DEVICE_UNAVAILABLE: "unavailable",
    ERR_RATE_LIMITED: "rate-limited",
    ERR_NOT_CONFIGURED: "not-configured",
};

/**
 * On-device structured output needs compile-time @Generable types on both
 * Android and iOS, so the schema travels in the prompt instead; the domain
 * validates the answer either way.
 */
const promptFor = (command: GenerateCommand) =>
    [
        command.prompt.instructions,
        "",
        "Answer with JSON only, matching this JSON Schema:",
        JSON.stringify(command.schema),
        "",
        command.prompt.input,
    ].join("\n");

/** One configure call for both sides: the module keeps a single Firebase app. */
let configured: Promise<void> | null = null;

const configure = (): Promise<void> => {
    if (!FirebaseHybrid) return Promise.resolve();
    configured ??= FirebaseHybrid.configure({
        apiKey: FIREBASE_CONFIG.apiKey,
        projectId: FIREBASE_CONFIG.projectId,
        appId: FIREBASE_CONFIG.appId,
        androidAppId: FIREBASE_ANDROID_APP_ID,
        appCheckDebugToken: APP_CHECK_DEBUG_TOKEN,
    }).catch((error: unknown) => {
        configured = null;
        throw error;
    });
    return configured;
};

/**
 * Firebase AI Logic hybrid inference on Android and iOS through the local
 * firebase-hybrid Expo module: Gemini Nano (Android) or Apple Foundation
 * Models (iOS) on the device when available, Gemini in the cloud otherwise.
 *
 * The cloud side exists because the module's App Check is the one a store
 * build can pass (Play Integrity); the JS SDK on a phone has only debug tokens.
 */
export class FirebaseHybridNativeModel implements LanguageModelPort {
    readonly preferredSource: InferenceSource;

    constructor(side: InferenceSource = "on-device") {
        this.preferredSource = side;
    }

    async readiness(): Promise<ModelReadiness> {
        if (!FirebaseHybrid) {
            return {status: "unavailable", reason: "native module not built"};
        }
        try {
            await configure();
            if (this.preferredSource === "cloud") {
                return {status: "ready", contextTokens: null};
            }
            const status = await FirebaseHybrid.status();
            if (status === "available") {
                return {
                    status: "ready",
                    contextTokens: ON_DEVICE_CONTEXT_TOKENS,
                };
            }
            if (status === "unavailable") {
                return {
                    status: "unavailable",
                    reason: "no on-device model on this phone",
                };
            }
            return {status: "preparing"};
        } catch (error) {
            return {status: "unavailable", reason: String(error)};
        }
    }

    async generate(command: GenerateCommand): Promise<Generation<unknown>> {
        if (!FirebaseHybrid) {
            throw new AiError("unavailable", "native module not built");
        }
        const startedAt = Date.now();
        try {
            await configure();
            const cloudOnly = this.preferredSource === "cloud";
            const reply = await FirebaseHybrid.generate({
                prompt: promptFor(command),
                cloudModel: FIREBASE_AI_CLOUD_MODEL,
                onDeviceOnly: !cloudOnly && Boolean(command.onDeviceOnly),
                // Binaries up to 0.1.0 (code 4) ignore this and prefer the
                // device, which still reaches the cloud on phones without
                // an on-device model.
                cloudOnly,
                maxOutputTokens: command.maxOutputTokens,
                temperature: command.temperature,
                jsonOutput: true,
            });
            return {
                value: parseJsonText(reply.text),
                source: reply.source,
                model:
                    reply.source === "on-device"
                        ? "gemini-nano"
                        : FIREBASE_AI_CLOUD_MODEL,
                latencyMs: Date.now() - startedAt,
            };
        } catch (error) {
            if (error instanceof AiError) throw error;
            const code = (error as {code?: string}).code ?? "";
            throw new AiError(
                REASON_BY_CODE[code] ?? "failed",
                (error as Error).message ?? String(error),
                {source: this.preferredSource, cause: error}
            );
        }
    }
}
