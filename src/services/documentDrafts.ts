import {
    type ApplicationDocuments,
    generateApplicationDocuments,
} from "@/career/application/generateApplicationDocuments";
import type {CoverLetterDraft, JobAnalysis, ResumeDraft} from "@/models/job";
import type {UserResumeData} from "@/models/user";

const clampList = (items: string[], max = 6) =>
    items.filter(Boolean).slice(0, max);

const buildResumeFallback = (
    analysis: JobAnalysis,
    userResumeData: UserResumeData
): ResumeDraft => ({
    fullName: userResumeData.profile.fullName,
    roleTitle: analysis.title,
    location: userResumeData.profile.location,
    email: userResumeData.profile.email,
    phone: userResumeData.profile.phone,
    linkedin: "",
    summary: userResumeData.profile.professionalSummary || analysis.summary,
    skills: clampList(
        userResumeData.profile.coreSkills.length
            ? userResumeData.profile.coreSkills
            : analysis.matchingSkills,
        10
    ),
    experience: userResumeData.profile.experienceHighlights.length
        ? [
              {
                  company: "",
                  title: "",
                  period: "",
                  bullets: clampList(
                      userResumeData.profile.experienceHighlights,
                      5
                  ),
              },
          ]
        : [],
    projects: [],
    education: userResumeData.profile.education,
});

const buildCoverFallback = (
    analysis: JobAnalysis,
    userResumeData: UserResumeData
): CoverLetterDraft => ({
    fullName: userResumeData.profile.fullName,
    roleTitle: analysis.title,
    company: analysis.company,
    hiringManager: "Hiring Manager",
    intro: `I am applying for the ${analysis.title} role at ${analysis.company}.`,
    bodyParagraphs: userResumeData.profile.professionalSummary
        ? [userResumeData.profile.professionalSummary]
        : [],
    closing:
        "Thank you for considering my application. I would welcome the opportunity to discuss how I can contribute.",
});

/**
 * Tailored drafts, or the profile as-is when the cloud is unreachable,
 * so the user still leaves with a usable document.
 */
export const buildDocumentDrafts = async (
    analysis: JobAnalysis,
    url: string,
    userResumeData: UserResumeData
): Promise<ApplicationDocuments | null> => {
    try {
        return await generateApplicationDocuments({
            job: analysis,
            url,
            profile: userResumeData.profile,
            resumeText: userResumeData.resumeText,
        });
    } catch (error) {
        console.warn(
            "[Documents] Tailoring failed, using profile as-is",
            error
        );
        return null;
    }
};

export const buildFallbackDrafts = (
    analysis: JobAnalysis,
    userResumeData: UserResumeData
) => ({
    resume: buildResumeFallback(analysis, userResumeData),
    coverLetter: buildCoverFallback(analysis, userResumeData),
});
