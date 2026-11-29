import type {Prompt} from "@/ai";
import type {CandidateProfile} from "@/models/user";
import {collapseWhitespace} from "../domain/text";

export type JobFitInput = {
    url: string;
    jobText: string;
    profile?: CandidateProfile;
};

const CLOUD_JOB_CHARS = 14_000;
/** Sized so instructions + profile + job fit a ~4k-token on-device window. */
const ON_DEVICE_JOB_CHARS = 5_000;
const ON_DEVICE_PROFILE_CHARS = 1_400;

const VERDICT_RULES = `Verdict rules:
- "skip" if the posting has a hard requirement the profile clearly fails (work authorization or visa, required location or on-site, required years or seniority far above the profile, a required licence or certification). List each one in dealbreakers.
- "apply" if the profile meets the core required skills and there are no dealbreakers.
- "stretch" otherwise.
Only list a dealbreaker when the posting states it as required AND the profile shows it is not met. Missing information is not a dealbreaker.

Evidence: for every missingSkills and dealbreakers item, "quote" is the sentence from the posting that states the requirement, copied exactly, character for character (under 180 characters). If you can't point to the posting's words, leave the item out.`;

const NEXT_STEP_RULES = `nextStep: one concrete, truthful action for this posting, written to the candidate. Point at something real in their profile they should surface, or say plainly why to skip. Never suggest claiming experience they don't have.`;

const CLOUD_INSTRUCTIONS = `You are Jobync's recruiter screen. Act as a senior technical recruiter doing a first resume screen, and write every sentence directly to the candidate ("you", "your"), never "the candidate" or "they".

Compare the candidate profile with the job posting and return JSON only, matching the schema.

Consider required and preferred technologies, years of experience, seniority, domain, leadership and ownership, responsibilities, transferable experience, and education or certifications only when the posting requires them. Do not penalize missing information unless the posting requires it.

matchScore: integer 0-100. 90+ excellent, 80-89 strong, 70-79 good, 60-69 partial, 40-59 weak, under 40 poor. Do not inflate it; a near-perfect score needs nearly every important requirement met.

keySkills: the most important skills the job requires, by hiring importance (max 10).
matchingSkills: only skills the profile demonstrates that satisfy a requirement. No inferred skills.
missingSkills: up to 5 important requirements not demonstrated anywhere in the profile, highest impact first, each with its quote. Never invent requirements.

${VERDICT_RULES}

${NEXT_STEP_RULES}

improvementSuggestions: up to 4 short, truthful ways to present existing experience better (wording, ordering, quantifying real results, a relevant certification to pursue).

summary: 2-3 sentences on fit.

Base every statement only on the profile and the posting. Never invent qualifications or gaps.`;

const ON_DEVICE_INSTRUCTIONS = `You screen job postings for a job seeker. Compare their profile with the posting. Write to them as "you". Use only facts in the text; never invent skills or requirements.

matchScore: 0-100, honest, not inflated.
keySkills: top required skills (max 8). matchingSkills: required skills their profile shows. missingSkills: up to 5 required skills their profile lacks, each with its quote.

${VERDICT_RULES}

${NEXT_STEP_RULES}

summary: 2 sentences. improvementSuggestions: up to 3 short truthful tips.`;

const compactProfile = (profile?: CandidateProfile) => {
    if (!profile) return "(no profile provided)";
    const text = [
        profile.location && `Location: ${profile.location}`,
        profile.professionalSummary &&
            `Summary: ${profile.professionalSummary}`,
        profile.coreSkills.length && `Skills: ${profile.coreSkills.join(", ")}`,
        profile.experienceHighlights.length &&
            `Experience: ${profile.experienceHighlights.join(" | ")}`,
        profile.education && `Education: ${profile.education}`,
    ]
        .filter(Boolean)
        .join("\n");
    return text.slice(0, ON_DEVICE_PROFILE_CHARS);
};

export const buildJobFitPrompts = (
    input: JobFitInput
): {cloud: Prompt; onDevice: Prompt} => {
    const jobText =
        collapseWhitespace(input.jobText) || "(no readable content)";
    return {
        cloud: {
            instructions: CLOUD_INSTRUCTIONS,
            input: [
                `Job URL: ${input.url}`,
                "",
                "Candidate profile (JSON):",
                input.profile
                    ? JSON.stringify(input.profile)
                    : "(no profile provided)",
                "",
                "Job posting:",
                jobText.slice(0, CLOUD_JOB_CHARS),
            ].join("\n"),
        },
        onDevice: {
            instructions: ON_DEVICE_INSTRUCTIONS,
            input: [
                `Job URL: ${input.url}`,
                "",
                "Profile:",
                compactProfile(input.profile),
                "",
                "Posting:",
                jobText.slice(0, ON_DEVICE_JOB_CHARS),
            ].join("\n"),
        },
    };
};
