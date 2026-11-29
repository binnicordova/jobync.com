import {AiError} from "./errors";
import type {JsonSchema} from "./JsonSchema";

const invalid = (path: string, expected: string) =>
    new AiError(
        "invalid-response",
        `Model output at "${path || "$"}" is not ${expected}`
    );

/**
 * Checks a parsed model answer against the schema. On-device providers
 * validate for us, but cloud JSON mode does not, so every result passes
 * through here before the domain sees it.
 */
export const validateAgainstSchema = (
    value: unknown,
    schema: JsonSchema,
    path = ""
): void => {
    switch (schema.type) {
        case "string":
            if (typeof value !== "string") throw invalid(path, "a string");
            if (schema.enum && !schema.enum.includes(value as string))
                throw invalid(path, `one of ${schema.enum.join(", ")}`);
            return;
        case "number":
        case "integer":
            if (typeof value !== "number" || Number.isNaN(value))
                throw invalid(path, "a number");
            if (schema.type === "integer" && !Number.isInteger(value))
                throw invalid(path, "an integer");
            return;
        case "boolean":
            if (typeof value !== "boolean") throw invalid(path, "a boolean");
            return;
        case "array":
            if (!Array.isArray(value)) throw invalid(path, "an array");
            value.forEach((item, index) => {
                validateAgainstSchema(item, schema.items, `${path}[${index}]`);
            });
            return;
        case "object": {
            if (
                typeof value !== "object" ||
                value === null ||
                Array.isArray(value)
            )
                throw invalid(path, "an object");
            const record = value as Record<string, unknown>;
            for (const key of schema.required ?? []) {
                if (!(key in record))
                    throw invalid(`${path}.${key}`, "present");
            }
            for (const [key, child] of Object.entries(schema.properties)) {
                if (key in record) {
                    validateAgainstSchema(record[key], child, `${path}.${key}`);
                }
            }
            return;
        }
    }
};

/** Parses model text as JSON, tolerating a ```json fenced block. */
export const parseJsonText = (raw: string): unknown => {
    const trimmed = raw.trim();
    if (!trimmed)
        throw new AiError("invalid-response", "Model returned no text");
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    try {
        return JSON.parse(fenced?.[1] ?? trimmed);
    } catch (cause) {
        throw new AiError("invalid-response", "Model returned invalid JSON", {
            cause,
        });
    }
};
