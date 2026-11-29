import {
    AUTO_TRIAGE_MIN_POSTING_CHARS,
    canAutoTriage,
    postingKey,
} from "./autoTriage";

const ready = {
    onDeviceModelReady: true,
    hasProfile: true,
    postingChars: AUTO_TRIAGE_MIN_POSTING_CHARS,
    alreadyTriaged: false,
};

describe("canAutoTriage", () => {
    it("runs when the device model is ready and the posting is real", () => {
        expect(canAutoTriage(ready)).toBe(true);
    });

    it.each([
        [
            "no on-device model (it would need the cloud)",
            {onDeviceModelReady: false},
        ],
        ["no resume profile yet", {hasProfile: false}],
        ["a stub page", {postingChars: 50}],
        ["a posting already checked", {alreadyTriaged: true}],
    ])("does not run with %s", (_, change) => {
        expect(canAutoTriage({...ready, ...change})).toBe(false);
    });
});

describe("postingKey", () => {
    it("ignores tracking parameters and fragments", () => {
        expect(
            postingKey("https://jobs.lever.co/acme/123?utm_source=x#apply")
        ).toBe(postingKey("https://jobs.lever.co/acme/123/"));
    });

    it("leaves non-URL ids alone", () => {
        expect(postingKey("pasted:abc:10")).toBe("pasted:abc:10");
    });
});
