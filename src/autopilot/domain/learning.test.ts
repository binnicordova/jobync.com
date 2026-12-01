import type {Application} from "./application";
import type {Lead} from "./lead";
import {
    boostFor,
    learn,
    levelOf,
    MAX_BOOST,
    NO_LESSONS,
    SILENCE_AFTER_MS,
} from "./learning";
import {rankLeads, type SearchPlan} from "./searchPlan";

const DAY = 24 * 60 * 60 * 1000;
const NOW = 2_000 * DAY;

const app = (
    id: string,
    title: string,
    company: string,
    reply?: Application["reply"],
    sentAt = NOW - 5 * DAY
): Application => ({
    id,
    posting: {
        board: "greenhouse",
        company,
        title,
        location: "Remote",
        postingUrl: `https://x/${id}`,
        applyUrl: `https://x/${id}/apply`,
    },
    status: "sent",
    sentAt,
    reply,
    updatedAt: sentAt,
});

const lead = (id: string, title: string, company = "Acme"): Lead => ({
    id,
    board: "greenhouse",
    company,
    title,
    location: "Remote",
    postingUrl: `https://x/${id}`,
    applyUrl: `https://x/${id}/apply`,
    text: "React Native TypeScript mobile",
    postedAt: NOW - DAY,
});

describe("what replies teach", () => {
    it("knows nothing before any answer, and changes nothing", () => {
        expect(learn([], NOW)).toEqual(NO_LESSONS);
        expect(
            boostFor(
                learn([app("a", "Mobile Engineer", "Acme")], NOW),
                lead("x", "Mobile Engineer")
            )
        ).toBe(0);
    });

    it("moves postings like the ones that got interviews up, and declined ones down", () => {
        const lessons = learn(
            [
                app("a", "Senior Mobile Engineer", "Linear", {
                    kind: "interview",
                    at: NOW - DAY,
                }),
                app("b", "Senior Mobile Engineer", "Vercel", {
                    kind: "offer",
                    at: NOW - DAY,
                }),
                app("c", "Junior Data Analyst", "Brex", {
                    kind: "declined",
                    at: NOW - DAY,
                }),
            ],
            NOW
        );
        expect(lessons.forward).toBe(2);
        expect(
            boostFor(lessons, lead("x", "Senior Mobile Engineer"))
        ).toBeGreaterThan(0);
        expect(
            boostFor(lessons, lead("y", "Junior Data Analyst"))
        ).toBeLessThan(0);
    });

    it("counts a long silence as a small no, and a recent one as nothing yet", () => {
        const quiet = learn(
            [
                app(
                    "a",
                    "Data Analyst",
                    "Brex",
                    undefined,
                    NOW - SILENCE_AFTER_MS - DAY
                ),
            ],
            NOW
        );
        expect(quiet.lessons).toBe(1);
        expect(boostFor(quiet, lead("x", "Data Analyst"))).toBeLessThan(0);
        const recent = learn(
            [app("a", "Data Analyst", "Brex", undefined, NOW - 3 * DAY)],
            NOW
        );
        expect(recent.lessons).toBe(0);
    });

    it("never pulls harder than the cap, however many offers", () => {
        const many = Array.from({length: 40}, (_, i) =>
            app(`a${i}`, "Senior Mobile Engineer", "Linear", {
                kind: "offer",
                at: NOW - DAY,
            })
        );
        expect(
            boostFor(
                learn(many, NOW),
                lead("x", "Senior Mobile Engineer", "Linear")
            )
        ).toBeLessThanOrEqual(MAX_BOOST);
    });

    it("reads seniority from the title", () => {
        expect(levelOf("Senior Software Engineer")).toBe("senior");
        expect(levelOf("Staff Engineer, Platform")).toBe("staff");
        expect(levelOf("Software Engineer Intern")).toBe("intern");
        expect(levelOf("Engineering Manager")).toBe("manager");
        expect(levelOf("Software Engineer")).toBe("mid");
    });
});

describe("ranking with what he learned", () => {
    const plan: SearchPlan = {
        roles: ["Mobile Engineer", "Data Engineer"],
        skills: ["react native"],
        locations: [],
        remoteOk: true,
    };
    const leads = [
        lead("data", "Data Engineer", "Initech"),
        lead("mobile", "Mobile Engineer", "Globex"),
    ];

    it("puts the kind of posting that got interviews first", () => {
        const before = rankLeads(plan, leads, 2, NOW).map(
            (item) => item.lead.id
        );
        const lessons = learn(
            [
                app("a", "Mobile Engineer", "Linear", {
                    kind: "interview",
                    at: NOW - DAY,
                }),
                app("b", "Data Engineer", "Brex", {
                    kind: "declined",
                    at: NOW - DAY,
                }),
            ],
            NOW
        );
        const after = rankLeads(plan, leads, 2, NOW, undefined, (item) =>
            boostFor(lessons, item)
        ).map((item) => item.lead.id);
        expect(before[0]).toBe("data");
        expect(after[0]).toBe("mobile");
    });

    it("never lets in a posting the plan keeps out", () => {
        const lessons = learn(
            Array.from({length: 10}, (_, i) =>
                app(`a${i}`, "Sales Manager", "Acme", {
                    kind: "offer",
                    at: NOW - DAY,
                })
            ),
            NOW
        );
        const ranked = rankLeads(
            plan,
            [lead("sales", "Sales Manager")],
            5,
            NOW,
            undefined,
            (item) => boostFor(lessons, item)
        );
        expect(ranked).toEqual([]);
    });
});
