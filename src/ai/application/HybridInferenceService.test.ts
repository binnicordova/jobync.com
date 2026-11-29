import {AiError} from "../domain/errors";
import type {InferenceSource} from "../domain/InferenceSource";
import type {
    LanguageModelPort,
    ModelReadiness,
} from "../domain/LanguageModelPort";
import type {InferenceRequest} from "../domain/Prompt";
import {HybridInferenceService} from "./HybridInferenceService";

const schema = {
    type: "object",
    required: ["answer"],
    properties: {answer: {type: "string"}},
    additionalProperties: false,
} as const;

const request: InferenceRequest = {
    task: "job-triage",
    schema,
    cloud: {instructions: "cloud", input: "in"},
    onDevice: {instructions: "device", input: "in"},
};

const fakeModel = (
    source: InferenceSource,
    behaviour: () => unknown,
    readiness: ModelReadiness = {status: "ready", contextTokens: 4096}
): LanguageModelPort & {calls: string[]} => {
    const calls: string[] = [];
    return {
        calls,
        preferredSource: source,
        readiness: async () => readiness,
        generate: async ({prompt}) => {
            calls.push(prompt.instructions);
            return {value: behaviour(), source, model: null, latencyMs: 1};
        },
    };
};

describe("HybridInferenceService", () => {
    it("answers on the device with the compact prompt when it can", async () => {
        const device = fakeModel("on-device", () => ({answer: "local"}));
        const cloud = fakeModel("cloud", () => ({answer: "remote"}));
        const ai = new HybridInferenceService({onDevice: device, cloud});

        const result = await ai.run(request, (v) => v as {answer: string});

        expect(result.source).toBe("on-device");
        expect(result.value.answer).toBe("local");
        expect(device.calls).toEqual(["device"]);
        expect(cloud.calls).toEqual([]);
    });

    it("falls back to the cloud with the full prompt when the device fails", async () => {
        const device = fakeModel("on-device", () => {
            throw new AiError("context-exceeded", "too long");
        });
        const cloud = fakeModel("cloud", () => ({answer: "remote"}));
        const events: string[] = [];
        const ai = new HybridInferenceService({
            onDevice: device,
            cloud,
            observer: (e) => events.push(`${e.attempted}:${e.outcome}`),
        });

        const result = await ai.run(request, (v) => v as {answer: string});

        expect(result.source).toBe("cloud");
        expect(cloud.calls).toEqual(["cloud"]);
        expect(events).toEqual(["on-device:failed", "cloud:success"]);
    });

    it("falls back when the device answer doesn't match the schema", async () => {
        const device = fakeModel("on-device", () => ({wrong: true}));
        const cloud = fakeModel("cloud", () => ({answer: "remote"}));
        const ai = new HybridInferenceService({onDevice: device, cloud});

        const result = await ai.run(request, (v) => v);
        expect(result.source).toBe("cloud");
    });

    it("never falls back after the user aborts", async () => {
        const device = fakeModel("on-device", () => {
            throw new AiError("aborted", "cancelled");
        });
        const cloud = fakeModel("cloud", () => ({answer: "remote"}));
        const ai = new HybridInferenceService({onDevice: device, cloud});

        await expect(ai.run(request, (v) => v)).rejects.toMatchObject({
            reason: "aborted",
        });
        expect(cloud.calls).toEqual([]);
    });

    it("skips the device when it is not ready", async () => {
        const device = fakeModel("on-device", () => ({answer: "local"}), {
            status: "unavailable",
            reason: "Expo Go",
        });
        const cloud = fakeModel("cloud", () => ({answer: "remote"}));
        const ai = new HybridInferenceService({onDevice: device, cloud});

        const result = await ai.run(request, (v) => v);
        expect(result.source).toBe("cloud");
        expect(device.calls).toEqual([]);
    });

    it("surfaces the last error when every route fails", async () => {
        const fail = () => {
            throw new AiError("failed", "boom");
        };
        const ai = new HybridInferenceService({
            onDevice: fakeModel("on-device", fail),
            cloud: fakeModel("cloud", fail),
        });
        await expect(ai.run(request, (v) => v)).rejects.toBeInstanceOf(AiError);
    });
});
