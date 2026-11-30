import type {ObjectJsonSchema, Prompt} from "@/ai";
import type {CandidateProfile} from "@/models/user";

const STRING_LIST = {type: "array", items: {type: "string"}} as const;

export const SEARCH_PLAN_SCHEMA = {
    type: "object",
    additionalProperties: false,
    required: ["roles", "skills", "locations", "remoteOk"],
    properties: {
        roles: {...STRING_LIST, maxItems: 6},
        skills: {...STRING_LIST, maxItems: 12},
        locations: {...STRING_LIST, maxItems: 4},
        remoteOk: {type: "boolean"},
    },
} as const satisfies ObjectJsonSchema;

const SEARCH_PLAN_INSTRUCTIONS = `You turn a resume profile into a job search plan. Return JSON only.

roles: up to 6 job titles this person could hold today, as employers write them in postings ("Mobile Engineer", "React Native Developer"). Cover the same function under different titles. No seniority words.
skills: up to 12 hard skills from the profile that postings name (tools, languages, methods). Only skills the profile shows.
locations: cities or countries where the profile says the person lives or works. Empty if unknown.
remoteOk: true unless the profile says the person wants on-site work only.

Use only the profile. Never add a skill or role it doesn't support.`;

const profileLines = (profile: CandidateProfile, maxChars: number) =>
    [
        profile.location && `Location: ${profile.location}`,
        profile.professionalSummary &&
            `Summary: ${profile.professionalSummary}`,
        profile.coreSkills.length && `Skills: ${profile.coreSkills.join(", ")}`,
        profile.experienceHighlights.length &&
            `Experience: ${profile.experienceHighlights.join(" | ")}`,
        profile.education && `Education: ${profile.education}`,
    ]
        .filter(Boolean)
        .join("\n")
        .slice(0, maxChars);

export const buildSearchPlanPrompts = (
    profile: CandidateProfile
): {cloud: Prompt; onDevice: Prompt} => ({
    cloud: {
        instructions: SEARCH_PLAN_INSTRUCTIONS,
        input: `Profile:\n${profileLines(profile, 8000)}`,
    },
    onDevice: {
        instructions: SEARCH_PLAN_INSTRUCTIONS,
        input: `Profile:\n${profileLines(profile, 2400)}`,
    },
});

export const COVER_LETTER_SCHEMA = {
    type: "object",
    additionalProperties: false,
    required: ["intro", "bodyParagraphs", "closing"],
    properties: {
        intro: {type: "string"},
        bodyParagraphs: {...STRING_LIST, maxItems: 3},
        closing: {type: "string"},
    },
} as const satisfies ObjectJsonSchema;

/**
 * Letter rules, after ai-job-search's echo-traps guidance: reuse the
 * posting's hard keywords, never its voice; every claim from the profile.
 */
const COVER_LETTER_INSTRUCTIONS = `You write a short cover letter for one job, in the applicant's own voice ("I"). Return JSON only.

intro: one or two sentences naming the role and the single strongest reason they fit, taken from the profile.
bodyParagraphs: two short paragraphs. Each ties one real piece of the profile's experience to one stated need of the posting.
closing: one sentence asking for a conversation.

Rules:
- Every fact about the applicant comes from the profile. Never add experience, years, employers or results the profile doesn't state.
- Reuse the posting's hard keywords exactly (tools, methods, the job title). Never copy its informal or unusual phrases or whole sentences; say the same thing in plain professional words.
- No greetings, names or signatures; the template adds them.
- Under 220 words in total.`;

export type CoverLetterInput = {
    readonly profile: CandidateProfile;
    readonly company: string;
    readonly title: string;
    readonly posting: string;
};

export const buildCoverLetterPrompts = (
    input: CoverLetterInput
): {cloud: Prompt; onDevice: Prompt} => {
    const head = `Role: ${input.title} at ${input.company}`;
    return {
        cloud: {
            instructions: COVER_LETTER_INSTRUCTIONS,
            input: `${head}\n\nProfile:\n${profileLines(input.profile, 6000)}\n\nPosting:\n${input.posting.slice(0, 12_000)}`,
        },
        onDevice: {
            instructions: COVER_LETTER_INSTRUCTIONS,
            input: `${head}\n\nProfile:\n${profileLines(input.profile, 1600)}\n\nPosting:\n${input.posting.slice(0, 3200)}`,
        },
    };
};
