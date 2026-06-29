import type {
    CoverLetterDraft,
    JobAnalysis,
    JobDocumentDrafts,
    ResumeDraft,
} from "@/models/job";
import type {UserResumeData} from "@/models/user";
import {generateDocumentDraftsWithDeepSeek} from "./deepseek";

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
            : analysis.matchingSkills.length
              ? analysis.matchingSkills
              : analysis.keySkills,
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
    intro: `I am excited to apply for the ${analysis.title} role at ${analysis.company}.`,
    bodyParagraphs: [
        userResumeData.profile.professionalSummary ||
            "My experience aligns strongly with your requirements.",
    ],
    closing:
        "Thank you for considering my application. I would welcome the opportunity to discuss how I can contribute.",
});

export const buildDocumentDrafts = async (
    analysis: JobAnalysis,
    url: string,
    userResumeData: UserResumeData
): Promise<JobDocumentDrafts> => {
    try {
        return await generateDocumentDraftsWithDeepSeek({
            job: analysis,
            url,
            userProfile: userResumeData.profile,
            resumeText: userResumeData.resumeText,
        });
    } catch {
        return {
            resume: buildResumeFallback(analysis, userResumeData),
            coverLetter: buildCoverFallback(analysis, userResumeData),
        };
    }
};
