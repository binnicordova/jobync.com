import * as FileSystem from "expo-file-system/legacy";
import type {CoverLetterDraft, ResumeDraft} from "@/models/job";
import {
    renderCoverLetterHtml,
    renderResumeHtml,
} from "@/templates/pdfTemplates";
import {createPdfFromHtml} from "@/utils/pdf";
import type {DocumentKind} from "../domain/formFill";
import type {AttachedFile} from "./pageScripts";

const slug = (value: string) =>
    value.replace(/[^a-zA-Z0-9]+/g, "_").slice(0, 40);

/**
 * Renders the documents the form asks for as PDFs on the device and returns
 * them as base64, ready for the fill script to attach.
 */
export const renderAttachments = async (
    drafts: {resume: ResumeDraft; coverLetter: CoverLetterDraft},
    kinds: readonly DocumentKind[]
): Promise<Partial<Record<DocumentKind, AttachedFile>>> => {
    const name = slug(drafts.resume.fullName || "Resume");
    const company = slug(drafts.coverLetter.company || "Company");
    const files: Partial<Record<DocumentKind, AttachedFile>> = {};
    for (const kind of new Set(kinds)) {
        const isResume = kind === "resume";
        const fileName = isResume
            ? `${name}_Resume_${company}`
            : `${name}_Cover_Letter_${company}`;
        const uri = await createPdfFromHtml(
            isResume
                ? renderResumeHtml(drafts.resume)
                : renderCoverLetterHtml(drafts.coverLetter),
            fileName
        );
        const base64 = await FileSystem.readAsStringAsync(uri, {
            encoding: FileSystem.EncodingType.Base64,
        });
        files[kind] = {name: `${fileName}.pdf`, base64};
    }
    return files;
};
