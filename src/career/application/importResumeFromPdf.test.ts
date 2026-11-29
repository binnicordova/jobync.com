import {type ResumeFile, ResumeImportError} from "../domain/resumeImport";
import {importResumeFromPdf} from "./importResumeFromPdf";

const pdf: ResumeFile = {
    name: "Resume.pdf",
    uri: "file:///cache/Resume.pdf",
    mimeType: "application/pdf",
    size: 120_000,
};

const RESUME_TEXT =
    "Alex Rivera — Mobile Engineer\r\n\r\n\r\n6 years building React Native and Expo apps in TypeScript, shipping to Google Play and the App Store.";

describe("importResumeFromPdf", () => {
    it("reads the picked PDF and returns normalized text", async () => {
        const selected: string[] = [];
        const result = await importResumeFromPdf({
            pickFile: async () => pdf,
            readPdfText: async () => RESUME_TEXT,
            onFileSelected: (file) => selected.push(file.name),
        });

        expect(result?.file).toBe(pdf);
        expect(result?.text).not.toMatch(/ |\r|\n{3}/);
        expect(selected).toEqual(["Resume.pdf"]);
    });

    it("returns null and reads nothing when the user cancels", async () => {
        const readPdfText = jest.fn();
        const result = await importResumeFromPdf({
            pickFile: async () => null,
            readPdfText,
        });
        expect(result).toBeNull();
        expect(readPdfText).not.toHaveBeenCalled();
    });

    it("rejects files that aren't PDFs before reading them", async () => {
        const readPdfText = jest.fn();
        await expect(
            importResumeFromPdf({
                pickFile: async () => ({
                    ...pdf,
                    name: "Resume.docx",
                    mimeType: "application/msword",
                }),
                readPdfText,
            })
        ).rejects.toMatchObject({reason: "unsupported-file"});
        expect(readPdfText).not.toHaveBeenCalled();
    });

    it("rejects files over 10 MB", async () => {
        await expect(
            importResumeFromPdf({
                pickFile: async () => ({...pdf, size: 11 * 1024 * 1024}),
                readPdfText: async () => RESUME_TEXT,
            })
        ).rejects.toMatchObject({reason: "unsupported-file"});
    });

    it("reports a scanned PDF (no text layer) as no-text", async () => {
        await expect(
            importResumeFromPdf({
                pickFile: async () => pdf,
                readPdfText: async () => "  \n ",
            })
        ).rejects.toBeInstanceOf(ResumeImportError);
    });

    it("passes reader failures through unchanged", async () => {
        const failure = new ResumeImportError("password-protected", "locked");
        await expect(
            importResumeFromPdf({
                pickFile: async () => pdf,
                readPdfText: async () => {
                    throw failure;
                },
            })
        ).rejects.toBe(failure);
    });
});
