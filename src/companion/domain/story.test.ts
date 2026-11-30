import {
    ago,
    chaptersOf,
    dayOf,
    endTrail,
    firstKindOf,
    firstLine,
    follow,
    listOf,
    markFirst,
    noteFirst,
    retell,
    startTrail,
    type TrailEvent,
} from "./story";

const read = (
    company: string,
    outcome: "pointed" | "walked-past",
    guarded = false
): TrailEvent => ({kind: "read", company, outcome, guarded});

const walk = (events: readonly TrailEvent[]) =>
    events.reduce(follow, startTrail(1000));

describe("a trail", () => {
    it("adds up what a run told him, each company once", () => {
        const trail = walk([
            read("Linear", "pointed"),
            read("Acme", "walked-past"),
            read("Globex", "walked-past", true),
            {kind: "brought", company: "Linear"},
            {kind: "brought", company: "Linear"},
            {kind: "asked", count: 2},
            {kind: "lost"},
        ]);
        expect(trail).toMatchObject({
            read: 3,
            pointed: ["Linear"],
            walkedPast: 2,
            growled: 1,
            brought: ["Linear"],
            asked: 2,
            lost: 1,
            endedAt: null,
        });
        expect(endTrail(trail, 5000).endedAt).toBe(5000);
    });

    it("is retold most telling first, only from what happened", () => {
        const trail = walk([
            read("Linear", "pointed"),
            read("Vercel", "pointed"),
            read("Acme", "walked-past"),
            read("Globex", "walked-past", true),
            {kind: "sent", company: "Vercel"},
            {kind: "brought", company: "Linear"},
        ]);
        expect(retell(trail)).toEqual([
            "He read 4 postings and pointed at Linear and Vercel.",
            "Sent your application to Vercel.",
            "Brought back the filled form for Linear.",
            "Walked past 2 that didn't fit, and growled at 1 with lines aimed at AI.",
        ]);
    });

    it("tells questions as asked, since the answer may have come since", () => {
        expect(
            retell(walk([read("G2i", "pointed"), {kind: "asked", count: 2}]))
        ).toContain("Asked you 2 questions.");
    });

    it("says plainly when nothing fit", () => {
        expect(retell(startTrail(0))).toEqual([
            "He found no new postings that fit your resume.",
        ]);
    });

    it("tells a growl on its own with a capital letter", () => {
        const trail = walk([read("Globex", "pointed", true)]);
        expect(retell(trail)[1]).toBe("Growled at 1 with lines aimed at AI.");
    });
});

describe("firsts", () => {
    it("come from a point, a bay and a fetch, nothing else", () => {
        expect(firstKindOf(read("Linear", "pointed"))).toBe("point");
        expect(firstKindOf(read("Linear", "walked-past"))).toBeNull();
        expect(firstKindOf({kind: "sent", company: "A"})).toBe("bay");
        expect(firstKindOf({kind: "brought", company: "A"})).toBe("fetch");
        expect(firstKindOf({kind: "asked", count: 1})).toBeNull();
    });

    it("happen once, and the trail remembers which were its own", () => {
        const firsts = noteFirst({}, "bay", {at: 1, company: "Linear"});
        expect(noteFirst(firsts, "bay", {at: 2, company: "Vercel"})).toBe(
            firsts
        );
        const trail = markFirst(markFirst(startTrail(0), "bay"), "bay");
        expect(trail.firsts).toEqual(["bay"]);
    });

    it("read as chapters, oldest first", () => {
        const chapters = chaptersOf({
            bay: {at: 30, company: "Linear"},
            scent: {at: 10},
            point: {at: 20, company: "Linear"},
        });
        expect(chapters.map((chapter) => chapter.line)).toEqual([
            "Took your scent",
            "First match: Linear",
            "First application sent: Linear",
        ]);
        expect(firstLine("fetch", {at: 0, company: "Vercel"})).toBe(
            "First form filled: Vercel"
        );
    });
});

describe("words", () => {
    it("lists companies without running long", () => {
        expect(listOf(["A"])).toBe("A");
        expect(listOf(["A", "B"])).toBe("A and B");
        expect(listOf(["A", "B", "C", "D"])).toBe("A, B and 2 more");
    });

    it("says how long ago in the units a person uses", () => {
        expect(ago(10_000)).toBe("just now");
        expect(ago(12 * 60_000)).toBe("12 min ago");
        expect(ago(3 * 3600_000)).toBe("3 h ago");
        expect(ago(30 * 3600_000)).toBe("yesterday");
        expect(ago(72 * 3600_000)).toBe("3 days ago");
        expect(dayOf(new Date(2026, 10, 30, 12).getTime())).toBe("Nov 30");
    });
});
