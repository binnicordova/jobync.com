/**
 * The structured-output schema dialect the AI layer accepts.
 *
 * It is the common subset that every provider supports: Gemini Nano and Apple
 * Foundation Models through Firebase AI Logic, Chrome's Prompt API, and Gemini in the
 * cloud. Objects are closed, and there are no unions, nulls, or references.
 */
export type JsonSchema = {readonly description?: string} & (
    | {readonly type: "string"; readonly enum?: readonly [string, ...string[]]}
    | {
          readonly type: "number" | "integer";
          readonly minimum?: number;
          readonly maximum?: number;
      }
    | {readonly type: "boolean"}
    | {
          readonly type: "array";
          readonly items: JsonSchema;
          readonly minItems?: number;
          readonly maxItems?: number;
      }
    | ObjectJsonSchema
);

export type ObjectJsonSchema = {
    readonly description?: string;
    readonly type: "object";
    readonly properties: Readonly<Record<string, JsonSchema>>;
    readonly required?: readonly string[];
    readonly additionalProperties: false;
};
