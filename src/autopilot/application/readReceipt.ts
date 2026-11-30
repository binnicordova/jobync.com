import {
    type HybridInferenceService,
    hybridInference,
    type ObjectJsonSchema,
    type Prompt,
} from "@/ai";
import {toText} from "@/career/domain/text";

const RECEIPT_SCHEMA = {
    type: "object",
    additionalProperties: false,
    required: ["received", "quote"],
    properties: {received: {type: "boolean"}, quote: {type: "string"}},
} as const satisfies ObjectJsonSchema;

const RECEIPT_INSTRUCTIONS = `You read the page an employer showed right after a job application form was submitted. It may be in any language. Return JSON only: {"received": true|false, "quote": "..."}.

received is true only when the page says, in its own words, that the application was submitted, sent or received. quote is that sentence, copied exactly from the page.
received is false, with quote "", when the page shows an error, a missing or invalid field, asks for a code or anything else, or says nothing about the application.`;

/** Words a receipt uses, in the languages the boards use. */
const RECEIPT_WORDS =
    /appl|submi|receiv|sent|thank|candida|postula|solicit|recib|envia|gracias|obrigad|recebid|merci|re[çc]u|bewerb|danke/i;

const squash = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Reads the page after Submit for a receipt the fixed phrases missed: the
 * employer's own wording, or another language. The model must quote the
 * page and the quote must be on it, so the bay still means the employer
 * said so, never a guess.
 */
export const readReceipt = async (
    pageText: string,
    signal?: AbortSignal,
    ai: HybridInferenceService = hybridInference
): Promise<string | null> => {
    const text = pageText.slice(0, 3000);
    if (squash(text).length < 10) return null;
    const prompt: Prompt = {
        instructions: RECEIPT_INSTRUCTIONS,
        input: `Page:\n${text}`,
    };
    const result = await ai.run(
        {
            task: "form-fact",
            schema: RECEIPT_SCHEMA,
            cloud: prompt,
            onDevice: prompt,
            temperature: 0,
            maxOutputTokens: 120,
            signal,
        },
        (value) => {
            const raw = value as {received?: unknown; quote?: unknown};
            return {received: raw.received === true, quote: toText(raw.quote)};
        }
    );
    const quote = result.value.quote.trim();
    return result.value.received &&
        quote.length >= 8 &&
        RECEIPT_WORDS.test(quote) &&
        squash(text).includes(squash(quote))
        ? quote
        : null;
};
