/**
 * Rules for turning a resume file into text the profile builder can use.
 * Pure: no file system, no platform code.
 */

/** A file the user picked; `uri` is whatever the platform reader accepts. */
export type ResumeFile = {
    readonly name: string;
    readonly uri: string;
    readonly mimeType: string | null;
    readonly size: number | null;
};

export type ResumeImportFailure =
    /** The user closed the picker. Not an error worth showing. */
    | "cancelled"
    /** The PDF has no text layer (a scan or a photo of a resume). */
    | "no-text"
    | "password-protected"
    | "unsupported-file"
    /** This build can't read PDFs (Expo Go has no native PDF module). */
    | "reader-unavailable"
    | "unreadable";

export class ResumeImportError extends Error {
    readonly reason: ResumeImportFailure;

    constructor(reason: ResumeImportFailure, message: string, cause?: unknown) {
        super(message, {cause});
        this.name = "ResumeImportError";
        this.reason = reason;
    }
}

/** Below this, the text is too thin to build a useful profile from. */
export const MIN_RESUME_CHARS = 80;
/** Resumes past this size are almost certainly not a resume. */
export const MAX_RESUME_FILE_BYTES = 10 * 1024 * 1024;

export const normalizeResumeText = (raw: string): string =>
    raw
        .replace(/ /g, " ")
        .replace(/\r/g, "\n")
        .replace(/[ \t]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim();

const looksLikePdf = (file: ResumeFile) =>
    file.mimeType === "application/pdf" ||
    file.name.toLocaleLowerCase().endsWith(".pdf");

/** Rejects files that can't be a PDF resume before any reading happens. */
export const assertReadableResumeFile = (file: ResumeFile): void => {
    if (!looksLikePdf(file)) {
        throw new ResumeImportError(
            "unsupported-file",
            `"${file.name}" isn't a PDF.`
        );
    }
    if (file.size !== null && file.size > MAX_RESUME_FILE_BYTES) {
        throw new ResumeImportError(
            "unsupported-file",
            `"${file.name}" is larger than 10 MB.`
        );
    }
};

/** Normalizes extracted text and checks there's enough of it. */
export const toResumeText = (extracted: string): string => {
    const text = normalizeResumeText(extracted);
    if (text.length < MIN_RESUME_CHARS) {
        throw new ResumeImportError(
            "no-text",
            "No readable text found in this PDF."
        );
    }
    return text;
};
