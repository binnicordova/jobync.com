import {
    besidePup,
    DEN_BAR,
    denHeight,
    denSlot,
    type Frame,
    PUP_BASE,
    placementOf,
    stageOf,
} from "./stage";

const PHONE: Frame = {width: 411, height: 891, top: 32, bottom: 24};
const SMALL: Frame = {width: 320, height: 568, top: 20, bottom: 0};

describe("stageOf", () => {
    it("gives a running search the trail, even over an open page", () => {
        expect(stageOf({busy: true, browsing: true})).toBe("trail");
        expect(stageOf({busy: false, browsing: true})).toBe("page");
        expect(stageOf({busy: false, browsing: false})).toBe("den");
    });
});

describe("placementOf", () => {
    const where = {sheetTop: 600, travel: 0};

    it("centres him under the den's top row, a quarter of the screen tall", () => {
        const den = placementOf("den", PHONE, where);
        const width = (PUP_BASE * den.scale * 124) / 80;
        expect(den.y).toBe(PHONE.top + DEN_BAR + 12);
        expect(den.x + width / 2).toBeCloseTo(PHONE.width / 2);
        expect(PUP_BASE * den.scale).toBeCloseTo(denHeight(PHONE));
        expect(denHeight(PHONE)).toBeLessThanOrEqual(PUP_BASE);
    });

    it("never draws him wider than a small screen", () => {
        const width = (denHeight(SMALL) * 124) / 80;
        expect(width).toBeLessThanOrEqual(SMALL.width - 48);
        expect(denSlot(SMALL)).toBeGreaterThan(denHeight(SMALL));
    });

    it("stands him on the trail sheet and walks him across it", () => {
        const start = placementOf("trail", PHONE, where);
        const end = placementOf("trail", PHONE, {...where, travel: 1});
        const height = PUP_BASE * start.scale;
        expect(start.y + height).toBeCloseTo(604);
        expect(start.x).toBe(16);
        expect(end.x + (height * 124) / 80).toBeCloseTo(PHONE.width - 16);
        // Travel past the end clamps.
        expect(placementOf("trail", PHONE, {...where, travel: 3}).x).toBe(
            end.x
        );
    });

    it("waits in the bottom corner on a page, with the page's button beside him", () => {
        const page = placementOf("page", PHONE, where);
        const width = (PUP_BASE * page.scale * 124) / 80;
        expect(page.x + width).toBeCloseTo(PHONE.width - 8);
        expect(page.y + PUP_BASE * page.scale).toBeCloseTo(
            PHONE.height - PHONE.bottom - 8
        );
        expect(besidePup(PHONE).right).toBeGreaterThan(width);
    });
});
