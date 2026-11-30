import {
    blinkGapMs,
    canFidget,
    canSettle,
    FIDGET_MS,
    type FIDGETS,
    fidgetGapMs,
    fidgetLengthMs,
    greetingFor,
    isNight,
    nextFidget,
    quirksOf,
    seededRandom,
    vitalsOf,
} from "./alive";
import {GREET_AFTER_MS, VITALS} from "./tuning";

const sequence = (...values: number[]) => {
    let index = 0;
    return () => values[index++ % values.length];
};

describe("fidgets", () => {
    it("only happen at rest: on a scent he can't be distracted", () => {
        expect(canFidget("rest")).toBe(true);
        expect(canFidget("sniff-trail")).toBe(false);
        expect(canFidget("beg")).toBe(false);
    });

    it("never repeat the last habit", () => {
        const random = seededRandom(7);
        let last = nextFidget(random, {last: null, night: false});
        for (let i = 0; i < 200; i += 1) {
            const next = nextFidget(random, {last, night: false});
            expect(next).not.toBe(last);
            last = next;
        }
    });

    it("lean on his favourite habit and on yawns at night", () => {
        const count = (
            night: boolean,
            favourite?: (typeof FIDGETS)[number]
        ) => {
            const random = seededRandom(3);
            const seen: Record<string, number> = {};
            for (let i = 0; i < 4000; i += 1) {
                const fidget = nextFidget(random, {
                    last: null,
                    night,
                    favourite,
                });
                seen[fidget] = (seen[fidget] ?? 0) + 1;
            }
            return seen;
        };
        expect(count(true).yawn).toBeGreaterThan(count(false).yawn * 2);
        expect(count(false, "scratch").scratch).toBeGreaterThan(
            count(false).scratch * 1.5
        );
    });

    it("never take exactly the same time twice", () => {
        expect(fidgetLengthMs(sequence(0), "yawn")).toBe(FIDGET_MS.yawn * 0.85);
        expect(fidgetLengthMs(sequence(1), "yawn")).toBeCloseTo(
            FIDGET_MS.yawn * 1.15
        );
    });
});

describe("settling", () => {
    it("never happens on a scent, and happens everywhere else", () => {
        expect(canSettle("sniff-trail")).toBe(false);
        expect(canSettle("point")).toBe(false);
        expect(canSettle("rest")).toBe(true);
        expect(canSettle("beg")).toBe(true);
        expect(canSettle("sleep")).toBe(true);
    });

    it("makes habits rarer and blinks slower", () => {
        const low = sequence(0);
        expect(fidgetGapMs(low, false, true)).toBeGreaterThan(
            fidgetGapMs(sequence(1), false, false)
        );
        expect(blinkGapMs(sequence(0.5), false, true)).toBe(
            blinkGapMs(sequence(0.5), false, false) * 2
        );
    });
});

describe("vitals", () => {
    it("pant after a bay, soften while petted, drowse at night", () => {
        expect(
            vitalsOf("rest", {night: false, panting: true, petted: false})
                .breathsPerMinute
        ).toBe(90);
        const petted = vitalsOf("rest", {
            night: false,
            panting: false,
            petted: true,
        });
        expect(petted.lidOpen).toBeLessThan(0.2);
        expect(petted.tail.hz).toBeGreaterThan(VITALS.rest.tail.hz);
        expect(
            vitalsOf("rest", {night: true, panting: false, petted: false})
                .lidOpen
        ).toBe(0.55);
    });
});

describe("time and absence", () => {
    it("knows night from day", () => {
        expect(isNight(new Date(2026, 10, 30, 23, 0))).toBe(true);
        expect(isNight(new Date(2026, 10, 30, 5, 59))).toBe(true);
        expect(isNight(new Date(2026, 10, 30, 6, 0))).toBe(false);
    });

    it("greets only after hours away", () => {
        expect(greetingFor(GREET_AFTER_MS - 1)).toBeNull();
        expect(greetingFor(GREET_AFTER_MS)).toBe("wag");
    });
});

describe("quirks", () => {
    it("stay the same for one install and differ between installs", () => {
        expect(quirksOf(42)).toEqual(quirksOf(42));
        const many = new Set(
            Array.from({length: 40}, (_, seed) => quirksOf(seed).favourite)
        );
        expect(many.size).toBeGreaterThan(3);
    });
});
