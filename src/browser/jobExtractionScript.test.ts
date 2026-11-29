import {buildExtractionScript} from "./jobExtractionScript";

describe("buildExtractionScript", () => {
    it("produces JavaScript that parses, so the WebView actually runs it", () => {
        // A broken escape here fails silently on device: the page never
        // replies and analysis runs without the posting text.
        expect(() => new Function(buildExtractionScript(7))).not.toThrow();
    });

    it("tags the reply with the request id", () => {
        expect(buildExtractionScript(42)).toContain("requestId: 42");
    });
});
