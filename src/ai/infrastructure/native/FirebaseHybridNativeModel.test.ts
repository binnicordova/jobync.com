import {FirebaseHybrid} from "../../../../modules/firebase-hybrid";
import type {GenerateCommand} from "../../domain/LanguageModelPort";
import {FirebaseHybridNativeModel} from "./FirebaseHybridNativeModel";

jest.mock("../../../../modules/firebase-hybrid", () => ({
    FirebaseHybrid: {
        configure: jest.fn(async () => undefined),
        status: jest.fn(async () => "unavailable"),
        generate: jest.fn(async () => ({text: '{"ok":true}', source: "cloud"})),
    },
}));

const native = FirebaseHybrid as unknown as {
    configure: jest.Mock;
    status: jest.Mock;
    generate: jest.Mock;
};

const command: GenerateCommand = {
    prompt: {instructions: "Read the resume.", input: "Ada Lovelace"},
    schema: {
        type: "object",
        properties: {ok: {type: "boolean"}},
        additionalProperties: false,
    },
    onDeviceOnly: true,
};

beforeEach(() => {
    native.generate.mockClear();
    native.status.mockClear();
});

describe("FirebaseHybridNativeModel", () => {
    // Store builds pass App Check only through the module (Play Integrity),
    // so cloud work on a phone must go through it, asking for the cloud.
    it("asks the module for the cloud only on its cloud side", async () => {
        const cloud = new FirebaseHybridNativeModel("cloud");

        const result = await cloud.generate(command);

        expect(native.generate).toHaveBeenCalledWith(
            expect.objectContaining({cloudOnly: true, onDeviceOnly: false})
        );
        expect(result).toMatchObject({value: {ok: true}, source: "cloud"});
    });

    it("is ready for the cloud without an on-device model", async () => {
        const cloud = new FirebaseHybridNativeModel("cloud");

        await expect(cloud.readiness()).resolves.toEqual({
            status: "ready",
            contextTokens: null,
        });
        expect(native.status).not.toHaveBeenCalled();
    });

    it("keeps the device side on the device", async () => {
        const device = new FirebaseHybridNativeModel();

        await device.generate(command);

        expect(native.generate).toHaveBeenCalledWith(
            expect.objectContaining({cloudOnly: false, onDeviceOnly: true})
        );
        await expect(device.readiness()).resolves.toMatchObject({
            status: "unavailable",
        });
    });

    it("configures the module once for both sides", async () => {
        await new FirebaseHybridNativeModel("cloud").readiness();
        await new FirebaseHybridNativeModel().readiness();

        expect(native.configure).toHaveBeenCalledTimes(1);
    });
});
