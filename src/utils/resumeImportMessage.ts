import {
    ResumeImportError,
    type ResumeImportFailure,
} from "@/career/domain/resumeImport";

const MESSAGES: Record<Exclude<ResumeImportFailure, "cancelled">, string> = {
    "no-text":
        "This PDF has no selectable text (it may be a scan). Export your resume as a text PDF and try again.",
    "password-protected":
        "This PDF is password-protected. Save a copy without a password and try again.",
    "unsupported-file": "Choose your resume as a PDF file, up to 10 MB.",
    "reader-unavailable":
        "This version of the app can't read PDFs. Open Jobync from its own build, not Expo Go.",
    unreadable: "This PDF couldn't be read. Try exporting it again.",
};

/** What to tell the user when importing a resume PDF fails, by cause. */
export const resumeImportMessage = (error: unknown): string | null => {
    if (!(error instanceof ResumeImportError)) return null;
    if (error.reason === "cancelled") return null;
    return MESSAGES[error.reason];
};
