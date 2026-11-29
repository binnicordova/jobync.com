import {extractText, isAvailable} from "expo-pdf-text-extract";
import type {PdfTextReader} from "../application/importResumeFromPdf";
import {ResumeImportError} from "../domain/resumeImport";

/**
 * iOS and Android: the platform's own PDF engine (PDFKit / PDFBox) through
 * expo-pdf-text-extract. Runs on the device; the PDF is never uploaded.
 */
export const readPdfText: PdfTextReader = async (file) => {
    if (!isAvailable()) {
        throw new ResumeImportError(
            "reader-unavailable",
            "This build can't read PDFs. Use the Jobync app instead of Expo Go."
        );
    }
    try {
        return await extractText(file.uri);
    } catch (error) {
        const code = (error as {code?: string}).code;
        if (code === "PASSWORD_REQUIRED" || code === "INCORRECT_PASSWORD") {
            throw new ResumeImportError(
                "password-protected",
                "This PDF is password-protected.",
                error
            );
        }
        throw new ResumeImportError(
            "unreadable",
            "This PDF couldn't be read.",
            error
        );
    }
};
