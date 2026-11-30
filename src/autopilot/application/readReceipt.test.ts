import type {HybridInferenceService, InferenceRequest} from "@/ai";
import {readReceipt} from "./readReceipt";

const modelSays = (value: {received: boolean; quote: string}) => {
    const calls: InferenceRequest[] = [];
    const ai = {
        run: async (
            request: InferenceRequest,
            parse: (raw: unknown) => unknown
        ) => {
            calls.push(request);
            return {
                value: parse(value),
                source: "on-device",
                model: null,
                latencyMs: 1,
            };
        },
    } as unknown as HybridInferenceService;
    return {ai, calls};
};

describe("reading the page after Send", () => {
    const page =
        "Acme Careers\nListo. Recibimos tu postulación para Mobile Engineer.\nVolver";

    it("takes a receipt quoted from the page, in any language", async () => {
        const {ai} = modelSays({
            received: true,
            quote: "Recibimos tu postulación para Mobile Engineer.",
        });
        expect(await readReceipt(page, undefined, ai)).toBe(
            "Recibimos tu postulación para Mobile Engineer."
        );
    });

    it("refuses a quote the page doesn't hold: the bay is never a guess", async () => {
        const {ai} = modelSays({
            received: true,
            quote: "Your application was received.",
        });
        expect(await readReceipt(page, undefined, ai)).toBeNull();
    });

    it("refuses a page the model says isn't a receipt", async () => {
        const {ai} = modelSays({received: false, quote: ""});
        expect(await readReceipt(page, undefined, ai)).toBeNull();
    });

    it("refuses a quote about something else", async () => {
        const {ai} = modelSays({received: true, quote: "Acme Careers Volver"});
        expect(
            await readReceipt("Acme Careers Volver menu", undefined, ai)
        ).toBeNull();
    });
});
