import {
    type HybridInferenceService,
    hybridInference,
    type ObjectJsonSchema,
} from "@/ai";
import type {JobAnalysis, JobDocumentDrafts} from "@/models/job";
import type {CandidateProfile} from "@/models/user";
import {
    evidencedSkills,
    measureCoverage,
    type SkillCoverage,
} from "../domain/skillCoverage";
import {toText, toTextList} from "../domain/text";
import {buildDocumentPrompt} from "../prompts/documentPrompts";

const STRING = {type: "string"} as const;
const STRING_LIST = {type: "array", items: STRING} as const;

const DRAFTS_SCHEMA = {
    type: "object",
    additionalProperties: false,
    required: ["resume", "coverLetter"],
    properties: {
        resume: {
            type: "object",
            additionalProperties: false,
            required: [
                "summary",
                "roleTitle",
                "skills",
                "experience",
                "projects",
                "education",
            ],
            properties: {
                roleTitle: STRING,
                linkedin: STRING,
                summary: STRING,
                skills: STRING_LIST,
                experience: {
                    type: "array",
                    maxItems: 6,
                    items: {
                        type: "object",
                        additionalProperties: false,
                        required: ["company", "title", "period", "bullets"],
                        properties: {
                            company: STRING,
                            title: STRING,
                            period: STRING,
                            bullets: STRING_LIST,
                        },
                    },
                },
                projects: {
                    type: "array",
                    maxItems: 4,
                    items: {
                        type: "object",
                        additionalProperties: false,
                        required: ["name", "bullets"],
                        properties: {name: STRING, bullets: STRING_LIST},
                    },
                },
                education: STRING,
            },
        },
        coverLetter: {
            type: "object",
            additionalProperties: false,
            required: ["intro", "bodyParagraphs", "closing"],
            properties: {
                hiringManager: STRING,
                intro: STRING,
                bodyParagraphs: STRING_LIST,
                closing: STRING,
            },
        },
    },
} as const satisfies ObjectJsonSchema;

type Rows = Array<Record<string, unknown>>;
const toRows = (value: unknown): Rows =>
    Array.isArray(value)
        ? value.filter((row): row is Record<string, unknown> =>
              Boolean(row && typeof row === "object")
          )
        : [];

/**
 * Builds the drafts. Contact details always come from the profile, never from
 * the model, and unknown fields stay empty instead of getting placeholders.
 */
const toDrafts = (
    value: unknown,
    profile: CandidateProfile,
    job: JobAnalysis
): JobDocumentDrafts => {
    const raw = value as Record<string, Record<string, unknown>>;
    const resume = raw.resume ?? {};
    const cover = raw.coverLetter ?? {};
    const roleTitle = toText(resume.roleTitle, job.title);

    return {
        resume: {
            fullName: profile.fullName,
            roleTitle,
            location: profile.location,
            email: profile.email,
            phone: profile.phone,
            linkedin: toText(resume.linkedin),
            summary: toText(resume.summary, profile.professionalSummary),
            skills: toTextList(resume.skills, 30),
            experience: toRows(resume.experience)
                .map((row) => ({
                    company: toText(row.company),
                    title: toText(row.title),
                    period: toText(row.period),
                    bullets: toTextList(row.bullets, 8),
                }))
                .filter((row) => row.bullets.length > 0)
                .slice(0, 6),
            projects: toRows(resume.projects)
                .map((row) => ({
                    name: toText(row.name),
                    bullets: toTextList(row.bullets, 6),
                }))
                .filter((row) => row.name && row.bullets.length > 0)
                .slice(0, 4),
            education: toText(resume.education, profile.education),
        },
        coverLetter: {
            fullName: profile.fullName,
            roleTitle,
            company: job.company,
            hiringManager: toText(cover.hiringManager, "Hiring Manager"),
            intro: toText(cover.intro),
            bodyParagraphs: toTextList(cover.bodyParagraphs, 6),
            closing: toText(cover.closing),
        },
    };
};

export type ApplicationDocuments = {
    drafts: JobDocumentDrafts;
    coverage: SkillCoverage;
};

/**
 * Use case: tailor the resume and cover letter to one posting.
 *
 * Cloud only (long context, careful writing). Features every skill you have
 * evidence for, with one revision pass if some are missing. It never patches
 * skills in by hand, and it reports honest coverage instead.
 */
export const generateApplicationDocuments = async (
    input: {
        job: JobAnalysis;
        url: string;
        profile: CandidateProfile;
        resumeText: string;
    },
    ai: HybridInferenceService = hybridInference
): Promise<ApplicationDocuments> => {
    const skills = evidencedSkills(input.job, input.profile, input.resumeText);

    const draft = async (uncovered?: string[]) =>
        (
            await ai.run(
                {
                    task: "document-generation",
                    schema: DRAFTS_SCHEMA,
                    cloud: buildDocumentPrompt({...input, skills, uncovered}),
                    temperature: 0.2,
                    maxOutputTokens: 2400,
                },
                (value) => toDrafts(value, input.profile, input.job)
            )
        ).value;

    const first = await draft();
    const firstCoverage = measureCoverage(first, skills);
    if (firstCoverage.uncovered.length === 0) {
        return {drafts: first, coverage: firstCoverage};
    }

    const revised = await draft(firstCoverage.uncovered);
    const revisedCoverage = measureCoverage(revised, skills);
    return revisedCoverage.covered.length >= firstCoverage.covered.length
        ? {drafts: revised, coverage: revisedCoverage}
        : {drafts: first, coverage: firstCoverage};
};
