import {isUntold, openingLength, openingOf, tallyAt} from "./opening";
import {endTrail, follow, startTrail, type Trail} from "./story";
import {GREET_AFTER_MS} from "./tuning";

const HOUR = 60 * 60 * 1000;
const NOW = 100 * HOUR;

const trailOf = (
    events: Parameters<typeof follow>[1][],
    endedAt: number | null = NOW - HOUR
): Trail => {
    const walked = events.reduce(follow, startTrail(NOW - 2 * HOUR));
    return endedAt === null ? walked : endTrail(walked, endedAt);
};

const fullTrail = trailOf([
    {kind: "read", company: "Linear", outcome: "pointed", guarded: false},
    {kind: "read", company: "Acme", outcome: "walked-past", guarded: false},
    {kind: "read", company: "Vercel", outcome: "pointed", guarded: false},
    {kind: "sent", company: "Linear"},
]);

const base = {
    trail: null,
    toldUntil: 0,
    lastOpenedAt: NOW - 10 * 60 * 1000,
    sentThisWeek: 0,
    still: false,
    now: NOW,
};

describe("the opening", () => {
    it("replays an untold trail: read, then found, then sent", () => {
        const beats = openingOf({...base, trail: fullTrail, sentThisWeek: 3});
        expect(beats.map((beat) => beat.pose)).toEqual([
            "sniff-trail",
            "point",
            "bay",
        ]);
        expect(beats.map((beat) => beat.tally)).toEqual([
            {label: "Read", from: 0, to: 3},
            {label: "Found", from: 0, to: 2},
            // The den counts the week: this trail adds its one send to two before.
            {label: "Sent", from: 2, to: 3},
        ]);
    });

    it("bays only when the trail really sent something", () => {
        const noSend = trailOf([
            {
                kind: "read",
                company: "Linear",
                outcome: "pointed",
                guarded: false,
            },
            {kind: "brought", company: "Linear"},
        ]);
        const poses = openingOf({...base, trail: noSend}).map((b) => b.pose);
        expect(poses).toEqual(["sniff-trail", "point"]);
        expect(poses).not.toContain("bay");
    });

    it("tells a trail once: a told trail gets no replay", () => {
        const told = {...base, trail: fullTrail, toldUntil: NOW - HOUR};
        expect(openingOf(told)).toEqual([]);
        expect(isUntold(fullTrail, NOW - HOUR)).toBe(false);
        expect(isUntold(fullTrail, NOW - 2 * HOUR)).toBe(true);
    });

    it("never replays a trail he is still on", () => {
        const out = trailOf(
            [
                {
                    kind: "read",
                    company: "Acme",
                    outcome: "pointed",
                    guarded: false,
                },
            ],
            null
        );
        expect(isUntold(out, 0)).toBe(false);
        expect(openingOf({...base, trail: out})).toEqual([]);
    });

    it("greets on the very first open and after hours away, and only then", () => {
        expect(openingOf({...base, lastOpenedAt: 0})).toEqual([
            {pose: "wag", ms: expect.any(Number)},
        ]);
        expect(
            openingOf({...base, lastOpenedAt: NOW - GREET_AFTER_MS})
        ).toHaveLength(1);
        expect(openingOf(base)).toEqual([]);
    });

    it("a trail with nothing to count falls back to the greeting rules", () => {
        const empty = trailOf([{kind: "lost"}]);
        expect(openingOf({...base, trail: empty})).toEqual([]);
        expect(
            openingOf({...base, trail: empty, lastOpenedAt: 0})
        ).toHaveLength(1);
    });

    it("has no beats under Reduce Motion or a screen reader", () => {
        expect(
            openingOf({...base, trail: fullTrail, lastOpenedAt: 0, still: true})
        ).toEqual([]);
    });

    it("stays short enough to never be in the way", () => {
        const beats = openingOf({...base, trail: fullTrail, sentThisWeek: 1});
        expect(openingLength(beats)).toBeLessThanOrEqual(2300);
    });
});

describe("a tally", () => {
    const tally = {label: "Read" as const, from: 0, to: 12};

    it("starts where it was and lands on the den's number", () => {
        expect(tallyAt(tally, 0)).toBe(0);
        expect(tallyAt(tally, 1)).toBe(12);
        expect(tallyAt(tally, 2)).toBe(12);
    });

    it("counts fast first and settles", () => {
        expect(tallyAt(tally, 0.5)).toBeGreaterThan(6);
    });
});
