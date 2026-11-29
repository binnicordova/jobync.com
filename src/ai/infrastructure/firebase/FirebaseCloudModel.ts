import {
    type GenerativeModel,
    GoogleAIBackend,
    getAI,
    getGenerativeModel,
} from "firebase/ai";
import {FIREBASE_AI_CLOUD_MODEL} from "@/constants/env";
import type {Generation} from "../../domain/Generation";
import type {
    GenerateCommand,
    LanguageModelPort,
    ModelReadiness,
} from "../../domain/LanguageModelPort";
import {parseJsonText} from "../../domain/validateSchema";
import {getFirebaseApp, isFirebaseConfigured} from "./firebaseApp";
import {mapFirebaseError} from "./mapFirebaseError";

/**
 * Gemini in the cloud through Firebase AI Logic. Same code on Android, iOS
 * and web. Structured output uses Gemini's native JSON Schema support.
 */
export class FirebaseCloudModel implements LanguageModelPort {
    readonly preferredSource = "cloud" as const;
    private model: GenerativeModel | null = null;

    async readiness(): Promise<ModelReadiness> {
        return isFirebaseConfigured()
            ? {status: "ready", contextTokens: null}
            : {status: "unavailable", reason: "Firebase is not configured"};
    }

    async generate(command: GenerateCommand): Promise<Generation<unknown>> {
        const startedAt = Date.now();
        try {
            const result = await this.getModel().generateContent(
                {
                    systemInstruction: command.prompt.instructions,
                    contents: [
                        {
                            role: "user",
                            parts: [{type: "text", text: command.prompt.input}],
                        },
                    ],
                    generationConfig: {
                        responseMimeType: "application/json",
                        responseJsonSchema: command.schema,
                        temperature: command.temperature,
                        maxOutputTokens: command.maxOutputTokens,
                    },
                },
                {signal: command.signal}
            );
            return {
                value: parseJsonText(result.response.text()),
                source: "cloud",
                model: FIREBASE_AI_CLOUD_MODEL,
                latencyMs: Date.now() - startedAt,
            };
        } catch (error) {
            throw mapFirebaseError(error, "cloud");
        }
    }

    private getModel(): GenerativeModel {
        if (!this.model) {
            const ai = getAI(getFirebaseApp(), {
                backend: new GoogleAIBackend(),
            });
            this.model = getGenerativeModel(ai, {
                model: FIREBASE_AI_CLOUD_MODEL,
            });
        }
        return this.model;
    }
}
