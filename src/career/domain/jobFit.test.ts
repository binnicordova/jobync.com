import {verifyQuote} from "./evidence";
import {atsBandFor, reconcileVerdict, toJobAnalysis} from "./jobFit";
import {evidencedSkills} from "./skillCoverage";

const POSTING =
    "Software Development Engineer - III (React Native). Must be authorized to work in India. Experience with Redux or Redux-Saga is required. Nice to have: GraphQL.";

const claim = (
    text: string,
    quote: string | null = "Must be authorized to work in India"
) => ({
    text,
    quote,
});

describe("verifyQuote", () => {
    it("keeps a quote that appears in the posting, ignoring case and spacing", () => {
        expect(
            verifyQuote("experience with  REDUX or Redux-Saga", POSTING)
        ).toBe("experience with  REDUX or Redux-Saga");
    });

    it("drops a quote the posting doesn't contain", () => {
        expect(verifyQuote("10+ years of Kotlin required", POSTING)).toBeNull();
    });

    it("drops quotes too short to mean anything", () => {
        expect(verifyQuote("Redux", POSTING)).toBeNull();
    });

    it("tolerates curly quotes and dash styles", () => {
        expect(
            verifyQuote("Software Development Engineer – III", POSTING)
        ).not.toBeNull();
    });
});

describe("job fit rules", () => {
    it("derives the ATS band from the score", () => {
        expect(atsBandFor(80)).toBe("High Match");
        expect(atsBandFor(60)).toBe("Medium Match");
        expect(atsBandFor(20)).toBe("Low Match");
    });

    it("forces skip when there is a verified dealbreaker", () => {
        expect(reconcileVerdict("apply", [claim("Work authorization")])).toBe(
            "skip"
        );
    });

    it("never says skip without a verified dealbreaker", () => {
        expect(reconcileVerdict("skip", [])).toBe("stretch");
        expect(reconcileVerdict("apply", [])).toBe("apply");
    });
});

describe("toJobAnalysis", () => {
    const generation = (value: Record<string, unknown>) => ({
        value: {
            company: "Groww",
            title: "SDE III",
            location: "Bengaluru",
            verdict: "skip",
            matchScore: 104,
            summary: "Strong React Native fit.",
            keySkills: ["React Native"],
            matchingSkills: ["React Native"],
            missingSkills: [],
            dealbreakers: [],
            nextStep: "Lead with your React Native work.",
            improvementSuggestions: [],
            ...value,
        },
        source: "on-device" as const,
        model: null,
        latencyMs: 10,
    });

    it("keeps verified quotes and the source it ran on", () => {
        const analysis = toJobAnalysis(
            generation({
                missingSkills: [
                    {
                        text: "Redux",
                        quote: "Experience with Redux or Redux-Saga is required",
                    },
                    {text: "Kotlin", quote: "Kotlin expert wanted"},
                ],
            }),
            POSTING
        );
        expect(analysis.matchPercentage).toBe(100);
        expect(analysis.inferenceSource).toBe("on-device");
        expect(analysis.missingSkills).toEqual([
            {
                text: "Redux",
                quote: "Experience with Redux or Redux-Saga is required",
            },
            {text: "Kotlin", quote: null},
        ]);
    });

    it("drops invented dealbreakers, so an unbacked skip becomes stretch", () => {
        const analysis = toJobAnalysis(
            generation({
                dealbreakers: [
                    {text: "US citizenship", quote: "Must be a US citizen"},
                ],
            }),
            POSTING
        );
        expect(analysis.dealbreakers).toEqual([]);
        expect(analysis.verdict).toBe("stretch");
    });

    it("keeps a dealbreaker the posting states, and skips", () => {
        const analysis = toJobAnalysis(
            generation({
                verdict: "apply",
                dealbreakers: [claim("Work authorization in India")],
            }),
            POSTING
        );
        expect(analysis.dealbreakers).toHaveLength(1);
        expect(analysis.verdict).toBe("skip");
    });
});

describe("evidencedSkills", () => {
    it("keeps missing skills out unless the resume shows them", () => {
        const skills = evidencedSkills(
            {
                matchingSkills: ["React"],
                keySkills: ["React", "Kubernetes", "GraphQL"],
                missingSkills: [
                    {text: "Kubernetes", quote: null},
                    {text: "GraphQL", quote: null},
                ],
            } as never,
            {
                professionalSummary: "",
                coreSkills: ["React"],
                experienceHighlights: [],
            } as never,
            "Built a GraphQL gateway for the mobile app."
        );
        expect(skills).toEqual(["React", "GraphQL"]);
    });
});
