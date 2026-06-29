export type CandidateProfile = {
    fullName: string;
    email: string;
    phone: string;
    location: string;
    professionalSummary: string;
    coreSkills: string[];
    experienceHighlights: string[];
    education: string;
};

export type UserResumeData = {
    resumeText: string;
    profile: CandidateProfile;
    updatedAt: number;
};
