import type {Generation, ObjectJsonSchema} from "@/ai";
import type {AtsScore, JobAnalysis, JobVerdict} from "@/models/job";
import {type EvidencedClaim, verifyQuote} from "./evidence";
import {toText, toTextList} from "./text";

/** A requirement plus the posting's exact words that state it. */
const CLAIM_SCHEMA = {
    type: "object",
    additionalProperties: false,
    required: ["text", "quote"],
    properties: {
        text: {type: "string", description: "The requirement, in a few words"},
        quote: {
            type: "string",
            description:
                "The sentence from the posting that states it, copied exactly",
        },
    },
} as const satisfies ObjectJsonSchema;

export const JOB_FIT_SCHEMA = {
    type: "object",
    additionalProperties: false,
    required: [
        "company",
        "title",
        "location",
        "verdict",
        "matchScore",
        "summary",
        "keySkills",
        "matchingSkills",
        "missingSkills",
        "dealbreakers",
        "nextStep",
        "improvementSuggestions",
    ],
    properties: {
        company: {type: "string"},
        title: {type: "string"},
        location: {type: "string"},
        verdict: {type: "string", enum: ["apply", "stretch", "skip"]},
        matchScore: {type: "integer", minimum: 0, maximum: 100},
        summary: {type: "string"},
        keySkills: {type: "array", items: {type: "string"}, maxItems: 10},
        matchingSkills: {type: "array", items: {type: "string"}, maxItems: 10},
        missingSkills: {type: "array", items: CLAIM_SCHEMA, maxItems: 5},
        dealbreakers: {type: "array", items: CLAIM_SCHEMA, maxItems: 3},
        nextStep: {type: "string"},
        improvementSuggestions: {
            type: "array",
            items: {type: "string"},
            maxItems: 4,
        },
    },
} as const satisfies ObjectJsonSchema;

const VERDICTS: readonly JobVerdict[] = ["apply", "stretch", "skip"];

/** ATS band is derived from the score, so the two can never disagree. */
export const atsBandFor = (score: number): AtsScore =>
    score >= 75 ? "High Match" : score >= 50 ? "Medium Match" : "Low Match";

const clampScore = (value: unknown) =>
    typeof value === "number" && Number.isFinite(value)
        ? Math.min(100, Math.max(0, Math.round(value)))
        : 0;

/**
 * Domain rules for the verdict:
 * - a verified dealbreaker always means "skip", whatever the model said;
 * - "skip" needs a verified dealbreaker, so an unbacked "skip" becomes
 *   "stretch". Small on-device models sometimes contradict themselves, and a
 *   wrong "skip" costs the user a job they could have had.
 */
export const reconcileVerdict = (
    proposed: JobVerdict,
    dealbreakers: readonly EvidencedClaim[]
): JobVerdict => {
    if (dealbreakers.length > 0) return "skip";
    return proposed === "skip" ? "stretch" : proposed;
};

const toClaims = (value: unknown, posting: string, max: number) =>
    (Array.isArray(value) ? value : [])
        .filter(
            (item): item is Record<string, unknown> =>
                Boolean(item) && typeof item === "object"
        )
        .map(
            (item): EvidencedClaim => ({
                text: toText(item.text),
                quote: verifyQuote(toText(item.quote), posting),
            })
        )
        .filter((claim) => claim.text)
        .slice(0, max);

/**
 * Maps a model answer into the domain. `posting` is the text the user opened;
 * every quote is checked against it, and dealbreakers without a verified
 * quote are dropped.
 */
export const toJobAnalysis = (
    generation: Generation<Record<string, unknown>>,
    posting: string
): JobAnalysis => {
    const raw = generation.value;
    const matchPercentage = clampScore(raw.matchScore);
    const dealbreakers = toClaims(raw.dealbreakers, posting, 3).filter(
        (claim) => claim.quote !== null
    );
    const proposed = VERDICTS.includes(raw.verdict as JobVerdict)
        ? (raw.verdict as JobVerdict)
        : "stretch";

    return {
        company: toText(raw.company, "Unknown company"),
        title: toText(raw.title, "Job opportunity"),
        location: toText(raw.location, "Location not specified"),
        verdict: reconcileVerdict(proposed, dealbreakers),
        matchPercentage,
        atsScore: atsBandFor(matchPercentage),
        summary: toText(raw.summary),
        keySkills: toTextList(raw.keySkills, 10),
        matchingSkills: toTextList(raw.matchingSkills, 10),
        missingSkills: toClaims(raw.missingSkills, posting, 5),
        dealbreakers,
        nextStep: toText(raw.nextStep),
        improvementSuggestions: toTextList(raw.improvementSuggestions, 4),
        inferenceSource: generation.source,
    };
};
