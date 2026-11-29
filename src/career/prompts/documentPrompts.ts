import type {Prompt} from "@/ai";
import type {JobAnalysis} from "@/models/job";
import type {CandidateProfile} from "@/models/user";
import {collapseWhitespace} from "../domain/text";

const MAX_RESUME_SUPPLEMENT_CHARS = 7_000;

const INSTRUCTIONS = `You are Jobync's resume tailoring engine. Act as the senior recruiter hiring for this role and rewrite the candidate's resume and cover letter so a recruiter and an ATS see their real fit. Return JSON only, matching the schema.

Sources: the candidate profile is the primary source of truth. The resume excerpt is supplemental context only. The job analysis defines what the role needs.

You may: rewrite the summary, reorder sections, prioritize the most relevant experience, rewrite bullets, improve ATS wording, emphasize transferable experience and real measurable impact, and drop what doesn't help.

You must NOT invent employers, companies, projects, job titles, responsibilities, technologies, achievements, education, certifications, metrics, dates or years of experience. Every statement must map to the profile or the resume excerpt. If an employer, title or period is unknown, leave it as "".

Experience bullets: prefer "Accomplished X as measured by Y by doing Z" when the source has a real metric. Without one, describe the observable outcome and do not invent numbers. Vary the verbs (improved, reduced, built, automated, led, designed...).

Skills to feature: work every "evidenced skill" in naturally, in the summary, the skills list, the experience bullets and the cover letter, wherever the source supports it. Do not add any skill that is not in that list or in the sources. Gaps are handled by the candidate, not hidden by the resume.

Cover letter: concise and specific. Explain why this person fits, show you understood what the company needs, reference real experience, use the role's language naturally. No generic AI phrases, no exaggerated enthusiasm.

Style: concise, credible, human. Avoid buzzword stuffing, generic adjectives and repetition.`;

export const buildDocumentPrompt = (input: {
    url: string;
    job: JobAnalysis;
    profile: CandidateProfile;
    resumeText: string;
    skills: string[];
    uncovered?: string[];
}): Prompt => {
    const lines = [
        `Job URL: ${input.url}`,
        `Company: ${input.job.company}`,
        `Role: ${input.job.title}`,
        `Location: ${input.job.location}`,
        `Role summary: ${input.job.summary}`,
        `Key skills for the role: ${input.job.keySkills.join(", ")}`,
        `Evidenced skills to feature: ${input.skills.join(", ") || "(none)"}`,
        `Recruiter suggestions: ${input.job.improvementSuggestions.join(" | ")}`,
        `Candidate profile (primary source, JSON): ${JSON.stringify(input.profile)}`,
        `Resume excerpt (supplemental only): ${
            collapseWhitespace(input.resumeText).slice(
                0,
                MAX_RESUME_SUPPLEMENT_CHARS
            ) || "(none)"
        }`,
    ];
    if (input.uncovered?.length) {
        lines.push(
            "",
            "Revision pass: keep the structure and make minimal edits.",
            `These evidenced skills are not mentioned yet; add each one only where the sources support it: ${input.uncovered.join(", ")}`
        );
    }
    return {instructions: INSTRUCTIONS, input: lines.join("\n")};
};
