import {
    deriveWatch,
    describePose,
    isWorking,
    poseOf,
    tapIntentOf,
    type WatchInput,
} from "./pose";

const watch = (overrides: Partial<WatchInput> = {}): WatchInput => ({
    activity: "resting",
    asks: 0,
    codeWait: false,
    budgetLeft: 10,
    ...overrides,
});

describe("deriveWatch", () => {
    it("begs first: an unanswered question blocks the work", () => {
        expect(deriveWatch(watch({asks: 1, activity: "reading"}))).toBe("beg");
        expect(deriveWatch(watch({codeWait: true}))).toBe("beg");
    });

    it("sniffs the air while searching and the trail while reading", () => {
        expect(deriveWatch(watch({activity: "searching"}))).toBe("sniff-air");
        expect(deriveWatch(watch({activity: "reading"}))).toBe("sniff-trail");
    });

    it("sleeps when the week's budget is spent, rests otherwise", () => {
        expect(deriveWatch(watch({budgetLeft: 0}))).toBe("sleep");
        expect(deriveWatch(watch())).toBe("rest");
    });
});

describe("poseOf", () => {
    it("shows the cue while it holds, then the watch", () => {
        expect(poseOf("beg", {kind: "bay"})).toBe("bay");
        expect(poseOf("beg", null)).toBe("beg");
    });

    it("knows which poses are work", () => {
        expect(isWorking("sniff-trail")).toBe(true);
        expect(isWorking("rest")).toBe(false);
    });
});

describe("describePose", () => {
    it("says what the pose shows, with the posting", () => {
        expect(
            describePose("point", {name: "Hubert", subject: "Engineer at Acme"})
        ).toBe("Hubert points at Engineer at Acme.");
        expect(describePose("beg", {name: "Hubert", asks: 2})).toBe(
            "Hubert needs 2 answers only you can give."
        );
        expect(describePose("beg", {name: "Hubert", codeWait: true})).toBe(
            "Hubert is waiting for a security code."
        );
    });
});

describe("tapIntentOf", () => {
    it("opens what he points at, answers what he begs for", () => {
        expect(
            tapIntentOf("point", {subjectId: "a1", asks: 1, codeWait: false})
        ).toBe("open");
        expect(tapIntentOf("beg", {asks: 1, codeWait: false})).toBe("answer");
        expect(tapIntentOf("beg", {asks: 1, codeWait: true})).toBe("code");
        expect(tapIntentOf("rest", {asks: 0, codeWait: false})).toBe("greet");
    });
});
