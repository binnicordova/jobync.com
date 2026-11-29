import type {InferenceRequest} from "./Prompt";
import {decideRoute} from "./RoutingPolicy";

const schema = {
    type: "object",
    properties: {ok: {type: "boolean"}},
    additionalProperties: false,
} as const;

const request = (
    overrides: Partial<InferenceRequest> = {}
): InferenceRequest => ({
    task: "job-triage",
    schema,
    cloud: {instructions: "full", input: "x".repeat(40_000)},
    onDevice: {instructions: "short", input: "posting"},
    ...overrides,
});

describe("decideRoute", () => {
    it("tries the device first, then the cloud, when the model is ready and the prompt fits", () => {
        const decision = decideRoute(request(), {
            status: "ready",
            contextTokens: 4096,
        });
        expect(decision.route).toEqual(["on-device", "cloud"]);
    });

    it("goes to the cloud when the platform has no on-device model", () => {
        expect(decideRoute(request(), null).route).toEqual(["cloud"]);
    });

    it("goes to the cloud while the on-device model is downloading", () => {
        expect(decideRoute(request(), {status: "preparing"}).route).toEqual([
            "cloud",
        ]);
    });

    it("goes to the cloud when the compact prompt exceeds the context budget", () => {
        const big = request({
            onDevice: {instructions: "", input: "x".repeat(12_000)},
        });
        const decision = decideRoute(big, {
            status: "ready",
            contextTokens: 4096,
        });
        expect(decision.route).toEqual(["cloud"]);
        expect(decision.reason).toMatch(/exceeds on-device budget/);
    });

    it("uses the reported context size instead of the default", () => {
        const big = request({
            onDevice: {instructions: "", input: "x".repeat(12_000)},
        });
        const decision = decideRoute(big, {
            status: "ready",
            contextTokens: 32_000,
        });
        expect(decision.route[0]).toBe("on-device");
    });

    it("keeps cloud-only tasks in the cloud even when the device is ready", () => {
        const decision = decideRoute(request({task: "document-generation"}), {
            status: "ready",
            contextTokens: 4096,
        });
        expect(decision.route).toEqual(["cloud"]);
    });

    it("keeps a task in the cloud when it has no on-device prompt", () => {
        const decision = decideRoute(request({onDevice: undefined}), {
            status: "ready",
            contextTokens: 4096,
        });
        expect(decision.route).toEqual(["cloud"]);
    });

    it("never routes an on-device-only request to the cloud", () => {
        const auto = request({routing: "on-device-only"});
        expect(
            decideRoute(auto, {status: "ready", contextTokens: 4096}).route
        ).toEqual(["on-device"]);
        expect(decideRoute(auto, {status: "preparing"}).route).toEqual([]);
        expect(decideRoute(auto, null).route).toEqual([]);
    });

    it("refuses on-device-only for cloud-only tasks", () => {
        const decision = decideRoute(
            request({task: "document-generation", routing: "on-device-only"}),
            {status: "ready", contextTokens: 4096}
        );
        expect(decision.route).toEqual([]);
    });
});
