import type {InferenceSource} from "@/ai";
import type {EvidencedClaim} from "@/career/domain/evidence";

export type {EvidencedClaim};

export type AtsScore = "High Match" | "Medium Match" | "Low Match";
export type JobDocumentType = "resume" | "cover-letter";

/**
 * The triage answer for one posting: is it worth your application?
 * - apply: you meet the core requirements
 * - stretch: real gaps, but none is a hard blocker
 * - skip: a hard requirement you clearly don't meet (a dealbreaker)
 */
export type JobVerdict = "apply" | "stretch" | "skip";

export type JobAnalysis = {
    company: string;
    title: string;
    location: string;
    verdict: JobVerdict;
    matchPercentage: number;
    summary: string;
    atsScore: AtsScore;
    keySkills: string[];
    matchingSkills: string[];
    /** Requirements the profile doesn't show, with the posting's words when verified. */
    missingSkills: EvidencedClaim[];
    /**
     * Hard requirements the profile clearly fails (visa, location, seniority,
     * licence). Always backed by a verified quote; unbacked ones are dropped.
     */
    dealbreakers: EvidencedClaim[];
    /** The one truthful thing to do next, for this posting. */
    nextStep: string;
    improvementSuggestions: string[];
    /** Where the analysis ran, shown in the UI. */
    inferenceSource: InferenceSource;
};

export type DocumentStatus = "generating" | "ready" | "error";

export type ResumeDraft = {
    fullName: string;
    roleTitle: string;
    location: string;
    email: string;
    phone: string;
    linkedin: string;
    summary: string;
    skills: string[];
    experience: Array<{
        company: string;
        title: string;
        period: string;
        bullets: string[];
    }>;
    projects: Array<{
        name: string;
        bullets: string[];
    }>;
    education: string;
};

export type CoverLetterDraft = {
    fullName: string;
    roleTitle: string;
    company: string;
    hiringManager: string;
    intro: string;
    bodyParagraphs: string[];
    closing: string;
};

export type JobDocumentDrafts = {
    resume: ResumeDraft;
    coverLetter: CoverLetterDraft;
};

export type JobDocument = {
    id: string;
    name: string;
    type: JobDocumentType;
    status: DocumentStatus;
    subtitle: string;
    localUri?: string;
    latexSource?: string;
    errorMessage?: string;
};

export type JobPhase =
    | "idle"
    | "detected"
    | "analyzing"
    | "analyzed"
    | "generating"
    | "generated";
