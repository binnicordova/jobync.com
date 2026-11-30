import type {
    Application,
    ApplicationStatus,
    HandoffReason,
} from "@/autopilot/domain/application";
import {type BriefInput, briefOf, inHours} from "./brief";

const app = (
    status: ApplicationStatus,
    reason?: HandoffReason,
    company = "Acme"
): Application => ({
    id: `${company}-${status}-${reason}`,
    posting: {
        board: "lever",
        company,
        title: "Engineer",
        location: "Remote",
        postingUrl: "https://jobs.lever.co/acme/1",
        applyUrl: "https://jobs.lever.co/acme/1/apply",
    },
    status,
    handoff: reason ? {reason, detail: `why ${reason}`} : undefined,
    updatedAt: 0,
});

const input = (overrides: Partial<BriefInput> = {}): BriefInput => ({
    hasProfile: true,
    busy: false,
    phase: "idle",
    runDetail: "",
    progress: null,
    reading: null,
    found: 0,
    asks: 0,
    askingApplications: 0,
    codeWait: null,
    codeReaderOn: false,
    sentThisWeek: 0,
    budget: 15,
    waiting: [],
    nextSearchInMs: null,
    ...overrides,
});

const words = (text = "") => text.split(/\s+/).filter(Boolean).length;

describe("briefOf", () => {
    it("asks for the resume before anything else", () => {
        const brief = briefOf(input({hasProfile: false, busy: true}));
        expect(brief.headline).toBe("Hubert applies for you");
        expect(brief.action).toEqual({kind: "add-resume", label: "Add resume"});
    });

    it("puts a security code ahead of answers and the run", () => {
        const brief = briefOf(
            input({busy: true, asks: 2, codeWait: {company: "Linear"}})
        );
        expect(brief.headline).toBe("Security code");
        expect(brief.detail).toBe("From Linear · paste it below");
        expect(brief.quiet?.kind).toBe("stop");
    });

    it("turns waiting questions into one short button", () => {
        const brief = briefOf(input({asks: 3, askingApplications: 2}));
        expect(brief.headline).toBe("3 questions");
        expect(brief.detail).toBe("2 applications wait");
        expect(brief.action).toEqual({kind: "answer", label: "Answer"});
    });

    it("tells a run by the company it reads, how far, and what it found", () => {
        const brief = briefOf(
            input({
                busy: true,
                phase: "reading",
                progress: {done: 1, total: 8},
                reading: "G2i",
                found: 2,
            })
        );
        expect(brief).toMatchObject({
            headline: "Reading G2i",
            detail: "2 of 8 · 2 found",
            quiet: {kind: "stop", label: "Stop"},
        });
        expect(
            briefOf(input({busy: true, phase: "discovering"})).headline
        ).toBe("Searching");
    });

    it("names the one company that needs you, and why in a few words", () => {
        const finish = app("needs-you", "captcha", "Brigit");
        const brief = briefOf(input({waiting: [finish]}));
        expect(brief.headline).toBe("Brigit needs you");
        expect(brief.detail).toBe("Human check on the form");
        expect(brief.action?.label).toBe("Finish Brigit");
    });

    it("counts several and lists who", () => {
        const brief = briefOf(
            input({
                waiting: [
                    app("needs-you", "questions", "G2i"),
                    app("needs-you", "finish", "G2i"),
                    app("needs-you", "rehearsal", "CookUnity"),
                ],
            })
        );
        expect(brief.headline).toBe("3 need you");
        expect(brief.detail).toBe("G2i and CookUnity");
        expect(brief.action?.label).toBe("Open G2i");
    });

    it("offers to send again a send that waits on the inbox", () => {
        const brief = briefOf(
            input({waiting: [app("needs-you", "unconfirmed")]})
        );
        expect(brief.detail).toBe("Check your email");
        expect(brief.action?.label).toBe("Send again");
        // Nothing waiting ever blocks the next search.
        expect(brief.quiet?.label).toBe("Search now");
    });

    it("rests when the week's budget is spent", () => {
        const brief = briefOf(input({sentThisWeek: 15}));
        expect(brief).toEqual({
            headline: "15 sent this week",
            detail: "Back on Monday",
        });
    });

    it("is caught up, with when the next search starts", () => {
        const brief = briefOf(
            input({phase: "done", nextSearchInMs: 7.4 * 3600_000})
        );
        expect(brief).toEqual({
            headline: "All caught up",
            detail: "Next search in 7 h",
            quiet: {kind: "search", label: "Search now"},
        });
    });

    it("says a failed search failed, with a way to try again", () => {
        const brief = briefOf(
            input({phase: "failed", runDetail: "Network request failed"})
        );
        expect(brief.headline).toBe("Search failed");
        expect(brief.quiet?.label).toBe("Try again");
    });

    it("keeps every headline to five words and every button to three", () => {
        const briefs = [
            input({hasProfile: false}),
            input({asks: 1, askingApplications: 1}),
            input({codeWait: {company: "Linear"}}),
            input({busy: true, phase: "reading", reading: "CookUnity"}),
            input({waiting: [app("needs-you", "finish", "ElevenLabs")]}),
            input({sentThisWeek: 15}),
            input(),
        ].map(briefOf);
        for (const brief of briefs) {
            expect(words(brief.headline)).toBeLessThanOrEqual(5);
            expect(words(brief.action?.label)).toBeLessThanOrEqual(3);
            expect(words(brief.quiet?.label)).toBeLessThanOrEqual(3);
        }
    });
});

describe("inHours", () => {
    it("rounds to whole hours and says so under one", () => {
        expect(inHours(20 * 60_000)).toBe("within the hour");
        expect(inHours(5.6 * 3600_000)).toBe("in 6 h");
    });
});
