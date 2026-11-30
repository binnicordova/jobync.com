import type {
    Application,
    ApplicationStatus,
    HandoffReason,
} from "./application";
import {
    byAttention,
    isBroughtBack,
    isHandedOver,
    type Situation,
    situationOf,
    tallyOf,
    waitingOnPerson,
    waitsOnPerson,
} from "./situation";

const app = (
    status: ApplicationStatus,
    reason?: HandoffReason,
    id = `${status}-${reason ?? "none"}`
): Application => ({
    id,
    posting: {
        board: "lever",
        company: "Acme",
        title: "Engineer",
        location: "Remote",
        postingUrl: "https://jobs.lever.co/acme/1",
        applyUrl: "https://jobs.lever.co/acme/1/apply",
    },
    status,
    handoff: reason ? {reason, detail: "detail"} : undefined,
    updatedAt: 0,
});

describe("situationOf", () => {
    it.each<[ApplicationStatus, HandoffReason | undefined, Situation]>([
        ["queued", undefined, "queued"],
        ["reading", undefined, "reading"],
        ["drafting", undefined, "drafting"],
        ["submitting", undefined, "submitting"],
        ["sent", undefined, "sent"],
        ["failed", undefined, "failed"],
        ["needs-you", "rehearsal", "rehearsed"],
        ["needs-you", "platform", "ready-elsewhere"],
        ["needs-you", "code", "send-again"],
        ["needs-you", "finish", "finish-there"],
        ["needs-you", "captcha", "finish-there"],
        ["needs-you", "unconfirmed", "check-email"],
        ["needs-you", "questions", "needs-answers"],
        ["needs-you", "login", "needs-you"],
        ["needs-you", "budget", "needs-you"],
        ["needs-you", "stretch", "needs-you"],
        ["needs-you", "no-form", "needs-you"],
        ["passed", "eligibility", "not-sent"],
        ["passed", "stretch", "not-sent"],
        ["passed", undefined, "passed-over"],
    ])("%s with %s reads as %s", (status, reason, expected) => {
        expect(situationOf(app(status, reason))).toBe(expected);
    });
});

describe("waits on the person", () => {
    it("counts every handoff except a rehearsal's filled form", () => {
        expect(waitsOnPerson("rehearsed")).toBe(false);
        expect(waitsOnPerson("needs-answers")).toBe(true);
        expect(waitsOnPerson("ready-elsewhere")).toBe(true);
        expect(waitsOnPerson("sent")).toBe(false);
    });

    it("hands over filled forms only, never a rehearsal's", () => {
        expect(isHandedOver("rehearsed")).toBe(false);
        expect(isHandedOver("ready-elsewhere")).toBe(true);
        expect(isHandedOver("finish-there")).toBe(true);
        expect(isHandedOver("needs-answers")).toBe(false);
    });
});

describe("tallyOf", () => {
    it("gives the queue's counters the same numbers it showed before", () => {
        const apps = [
            app("sent", undefined, "a"),
            app("sent", undefined, "b"),
            app("needs-you", "rehearsal", "c"),
            app("needs-you", "questions", "d"),
            app("needs-you", "captcha", "e"),
            app("passed", "eligibility", "f"),
        ];
        const tally = tallyOf(apps);
        expect(tally.sent).toBe(2);
        expect(tally.rehearsed).toBe(1);
        // Before: count("needs-you") - ready = 3 - 1.
        expect(waitingOnPerson(tally)).toBe(2);
        expect(tally["not-sent"]).toBe(1);
    });
});

describe("byAttention", () => {
    it("puts what only the person can move first and walked-past last", () => {
        const sorted = byAttention([
            app("passed", undefined, "passed"),
            app("sent", undefined, "sent"),
            app("needs-you", "rehearsal", "rehearsed"),
            app("needs-you", "questions", "answers"),
            app("needs-you", "captcha", "finish"),
        ]);
        expect(sorted.map((item) => item.id)).toEqual([
            "answers",
            "finish",
            "sent",
            "rehearsed",
            "passed",
        ]);
    });

    it("keeps the newest first within one kind, without touching the input", () => {
        const older = {...app("sent", undefined, "older"), updatedAt: 1};
        const newer = {...app("sent", undefined, "newer"), updatedAt: 2};
        const input = [older, newer];
        expect(byAttention(input).map((item) => item.id)).toEqual([
            "newer",
            "older",
        ]);
        expect(input[0].id).toBe("older");
    });
});

describe("isBroughtBack", () => {
    it("leaves out what he walked past", () => {
        expect(isBroughtBack(app("passed", "eligibility"))).toBe(false);
        expect(isBroughtBack(app("passed"))).toBe(false);
        expect(isBroughtBack(app("sent"))).toBe(true);
        expect(isBroughtBack(app("needs-you", "rehearsal"))).toBe(true);
    });
});
