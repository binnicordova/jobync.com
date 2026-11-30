export type CandidateProfile = {
    fullName: string;
    email: string;
    phone: string;
    location: string;
    professionalSummary: string;
    coreSkills: string[];
    experienceHighlights: string[];
    education: string;
    /** Most recent employer and title, as the resume states them. */
    currentCompany?: string;
    currentTitle?: string;
};

export type UserResumeData = {
    resumeText: string;
    profile: CandidateProfile;
    updatedAt: number;
};
