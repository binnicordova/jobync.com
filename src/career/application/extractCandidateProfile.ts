import {
    type HybridInferenceService,
    hybridInference,
    type ObjectJsonSchema,
} from "@/ai";
import type {CandidateProfile} from "@/models/user";
import {toText, toTextList} from "../domain/text";

const PROFILE_SCHEMA = {
    type: "object",
    additionalProperties: false,
    required: [
        "fullName",
        "email",
        "phone",
        "location",
        "professionalSummary",
        "coreSkills",
        "experienceHighlights",
        "education",
    ],
    properties: {
        fullName: {type: "string"},
        email: {type: "string"},
        phone: {type: "string"},
        location: {type: "string"},
        professionalSummary: {type: "string"},
        coreSkills: {type: "array", items: {type: "string"}, maxItems: 12},
        experienceHighlights: {
            type: "array",
            items: {type: "string"},
            maxItems: 8,
        },
        education: {type: "string"},
        currentCompany: {
            type: "string",
            description: "Employer of the most recent role, empty if none",
        },
        currentTitle: {
            type: "string",
            description: "Title of the most recent role, empty if none",
        },
    },
} as const satisfies ObjectJsonSchema;

const MAX_RESUME_CHARS = 20_000;
/** Resumes up to this size are parsed on the device and never uploaded. */
const ON_DEVICE_RESUME_CHARS = 6_000;

const RULES = `Rules:
- Never invent names, contacts, locations, companies, titles, dates, years, skills, education, certifications, metrics or achievements.
- If a value is missing, use "" for strings and [] for lists.
- Use only the resume text; no outside knowledge.`;

const CLOUD_INSTRUCTIONS = `You are Jobync's resume parser. Return JSON only, matching the schema.

Priority: 1) truthfulness to the resume, 2) valid JSON, 3) recruiter-quality writing.

1) Read the header/contact, summary, skills, experience, projects, education and certifications.
2) Fill each field from direct evidence first; synthesize only from resume content.
3) professionalSummary: 4+ sentences covering who (role, and years only if stated), what (core skills and approach) and value (the 1-2 strongest measurable wins in the resume).
4) experienceHighlights: strong recruiter-facing bullets. Use "Accomplished X as measured by Y, by doing Z" when the resume has a real metric; otherwise stay specific without inventing numbers.

${RULES}`;

const ON_DEVICE_INSTRUCTIONS = `Extract a structured profile from this resume. Return JSON matching the schema. professionalSummary: 3 sentences. experienceHighlights: up to 6 short bullets that keep the resume's real facts and numbers.

${RULES}`;

const toCandidateProfile = (value: unknown): CandidateProfile => {
    const raw = value as Record<string, unknown>;
    return {
        fullName: toText(raw.fullName),
        email: toText(raw.email),
        phone: toText(raw.phone),
        location: toText(raw.location),
        professionalSummary: toText(raw.professionalSummary),
        coreSkills: toTextList(raw.coreSkills, 12),
        experienceHighlights: toTextList(raw.experienceHighlights, 8),
        education: toText(raw.education),
        currentCompany: toText(raw.currentCompany),
        currentTitle: toText(raw.currentTitle),
    };
};

/**
 * Use case: turn pasted resume text into a candidate profile.
 * The resume is personal data, so it stays on the device when it fits.
 */
export const extractCandidateProfile = async (
    resumeText: string,
    ai: HybridInferenceService = hybridInference
): Promise<CandidateProfile> => {
    const text = resumeText
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, MAX_RESUME_CHARS);
    const input = `Resume text:\n${text}`;

    const generation = await ai.run(
        {
            task: "profile-extraction",
            schema: PROFILE_SCHEMA,
            cloud: {instructions: CLOUD_INSTRUCTIONS, input},
            onDevice:
                text.length <= ON_DEVICE_RESUME_CHARS
                    ? {instructions: ON_DEVICE_INSTRUCTIONS, input}
                    : undefined,
            temperature: 0.1,
            maxOutputTokens: 1000,
        },
        toCandidateProfile
    );
    return generation.value;
};
