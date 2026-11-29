import type {JobAnalysis, JobDocumentDrafts} from "@/models/job";
import type {CandidateProfile} from "@/models/user";
import {mentions, uniqueCaseInsensitive} from "./text";

const MAX_SKILLS = 30;

/**
 * Skills the documents should feature: the job's skills that the candidate
 * actually has evidence for. Missing keywords are deliberately left out:
 * putting a skill you don't have into your resume gets you an interview you
 * then fail. They stay visible in the analysis as gaps instead.
 */
export const evidencedSkills = (
    job: JobAnalysis,
    profile: CandidateProfile,
    resumeText: string
): string[] => {
    const evidence = [
        resumeText,
        profile.professionalSummary,
        profile.coreSkills.join(" "),
        profile.experienceHighlights.join(" "),
    ].join(" ");

    const candidates = uniqueCaseInsensitive(
        [
            ...job.matchingSkills,
            ...job.keySkills,
            ...job.missingSkills.map((claim) => claim.text),
        ],
        MAX_SKILLS * 2
    );
    const matched = new Set(
        job.matchingSkills.map((s) => s.toLocaleLowerCase())
    );

    return candidates
        .filter(
            (skill) =>
                matched.has(skill.toLocaleLowerCase()) ||
                mentions(evidence, skill)
        )
        .slice(0, MAX_SKILLS);
};

export type SkillCoverage = {
    readonly covered: string[];
    readonly uncovered: string[];
};

/** Which evidenced skills the generated resume and cover letter mention. */
export const measureCoverage = (
    drafts: JobDocumentDrafts,
    skills: string[]
): SkillCoverage => {
    const text = [
        drafts.resume.summary,
        drafts.resume.skills.join(" "),
        drafts.resume.experience.flatMap((row) => row.bullets).join(" "),
        drafts.resume.projects.flatMap((row) => row.bullets).join(" "),
        drafts.coverLetter.intro,
        drafts.coverLetter.bodyParagraphs.join(" "),
    ].join(" ");

    const covered: string[] = [];
    const uncovered: string[] = [];
    for (const skill of skills) {
        (mentions(text, skill) ? covered : uncovered).push(skill);
    }
    return {covered, uncovered};
};
