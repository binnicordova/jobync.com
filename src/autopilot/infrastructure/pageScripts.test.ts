import {buildHighlightScript, buildScanScript} from "./pageScripts";

describe("buildHighlightScript", () => {
    it("marks the posting's words in the evidence yellow the companion smells", () => {
        const script = buildHighlightScript(7, ["We ship React Native apps."]);
        expect(script).toContain("'rgba(255, 196, 0, 0.35)'");
        expect(script).toContain("0 0 0 3px rgba(255, 196, 0, 0.35)");
        expect(script).toContain('"We ship React Native apps."');
        expect(script).toContain("requestId: 7");
        // Scrolled high, clear of the queue at the bottom of the screen.
        expect(script).toContain("block: 'start'");
        expect(script).toContain("scrollMarginTop");
    });
});

describe("buildScanScript", () => {
    it("remembers each field's own name, so a rebuilt form can be filled", () => {
        const script = buildScanScript(3);
        expect(script).toContain("window.__jobyncLocators[id]");
        expect(script).toContain("el.getAttribute('name')");
    });
});
