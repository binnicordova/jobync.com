import type {Application} from "../domain/application";
import {milestonesOf, subjectOf} from "./milestones";

const app = (overrides: Partial<Application> = {}): Application => ({
    id: "a1",
    posting: {
        board: "lever",
        company: "Acme",
        title: "Engineer",
        location: "Remote",
        postingUrl: "https://jobs.lever.co/acme/1",
        applyUrl: "https://jobs.lever.co/acme/1/apply",
    },
    status: "reading",
    updatedAt: 0,
    ...overrides,
});

const none = new Set<string>();

describe("milestonesOf", () => {
    it("names the posting it is about", () => {
        expect(subjectOf(app())).toBe("Engineer at Acme");
    });

    it("says nothing when a status is emitted again (a letter recorded while drafting)", () => {
        const drafting = app({status: "drafting", verdict: "apply"});
        expect(
            milestonesOf(
                {type: "application", application: drafting},
                {previous: drafting, waitingKeys: none}
            )
        ).toEqual([]);
    });

    it("carries the guarded lines with the judgement", () => {
        const [judged] = milestonesOf(
            {
                type: "application",
                application: app({
                    status: "drafting",
                    verdict: "apply",
                    matchPercentage: 82,
                    suspiciousLines: 2,
                }),
            },
            {previous: app(), waitingKeys: none}
        );
        expect(judged).toMatchObject({
            type: "judged",
            fit: "match",
            matchPercentage: 82,
            guardedLines: 2,
        });
    });

    it("does not treat answers going back to sending as a judgement", () => {
        expect(
            milestonesOf(
                {
                    type: "application",
                    application: app({status: "submitting"}),
                },
                {
                    previous: app({status: "needs-you"}),
                    waitingKeys: none,
                }
            )
        ).toEqual([]);
    });

    it("asks only about questions that weren't already waiting", () => {
        const question = {
            key: "visa",
            question: "Visa?",
            kind: "text" as const,
            options: [],
            topic: "other" as const,
        };
        const event = {
            type: "questions" as const,
            id: "a1",
            questions: [question],
        };
        expect(milestonesOf(event, {waitingKeys: none})).toEqual([
            {type: "asked", id: "a1", newQuestions: 1},
        ]);
        expect(milestonesOf(event, {waitingKeys: new Set(["visa"])})).toEqual(
            []
        );
    });

    it("reports a failed run and a requested code", () => {
        expect(
            milestonesOf(
                {type: "phase", phase: "failed", detail: "x"},
                {waitingKeys: none}
            )
        ).toEqual([{type: "failed"}]);
        expect(
            milestonesOf(
                {type: "code-needed", id: "a1", company: "Acme"},
                {waitingKeys: none}
            )
        ).toEqual([{type: "code-requested", id: "a1"}]);
    });
});
