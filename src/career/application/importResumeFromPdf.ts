import {
    assertReadableResumeFile,
    type ResumeFile,
    toResumeText,
} from "../domain/resumeImport";

/** Port: asks the user for a PDF. Resolves null when they cancel. */
export type ResumeFilePicker = () => Promise<ResumeFile | null>;

/** Port: returns the text layer of a PDF. Throws ResumeImportError. */
export type PdfTextReader = (file: ResumeFile) => Promise<string>;

export type ResumeImport = {
    readonly file: ResumeFile;
    readonly text: string;
};

/**
 * Use case: pick a resume PDF and read its text, on the device.
 * Returns null when the user cancels; throws ResumeImportError otherwise.
 * Building the profile from the text is a separate step
 * (extractCandidateProfile), so this works without any AI.
 */
export const importResumeFromPdf = async (deps: {
    pickFile: ResumeFilePicker;
    readPdfText: PdfTextReader;
    /** Called once a file is chosen, before reading starts (for progress UI). */
    onFileSelected?: (file: ResumeFile) => void;
}): Promise<ResumeImport | null> => {
    const file = await deps.pickFile();
    if (!file) return null;

    assertReadableResumeFile(file);
    deps.onFileSelected?.(file);
    const text = toResumeText(await deps.readPdfText(file));
    return {file, text};
};
