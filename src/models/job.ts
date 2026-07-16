export type AtsScore = "High Match" | "Medium Match" | "Low Match";
export type JobDocumentType = "resume" | "cover-letter";

export type JobAnalysis = {
    company: string;
    title: string;
    location: string;
    matchPercentage: number;
    summary: string;
    atsScore: AtsScore;
    keySkills: string[];
    matchingSkills: string[];
    missingKeywords: string[];
    improvementSuggestions: string[];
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
