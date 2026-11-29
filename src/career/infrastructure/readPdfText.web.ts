import type {PdfTextReader} from "../application/importResumeFromPdf";
import {ResumeImportError} from "../domain/resumeImport";

/**
 * Web: PDF.js through unpdf, in the browser. Loaded on demand so the PDF
 * engine only downloads when someone actually imports a resume.
 */
export const readPdfText: PdfTextReader = async (file) => {
    try {
        const {extractText, getDocumentProxy} = await import("unpdf");
        const bytes = new Uint8Array(
            await (await fetch(file.uri)).arrayBuffer()
        );
        const pdf = await getDocumentProxy(bytes);
        const {text} = await extractText(pdf, {mergePages: true});
        return text;
    } catch (error) {
        const name = (error as {name?: string}).name;
        if (name === "PasswordException") {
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
