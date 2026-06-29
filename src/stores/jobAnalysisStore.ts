import {atom} from "jotai";
import type {JobAnalysis, JobDocument, JobPhase} from "@/models/job";
import {analyzeJobWithDeepSeek} from "@/services/deepseek";
import {buildDocumentDrafts} from "@/services/documentDrafts";
import {userResumeDataAtom} from "@/stores/user";
import {
    renderCoverLetterLatex,
    renderResumeLatex,
} from "@/templates/latexTemplates";
import {
    renderCoverLetterHtml,
    renderResumeHtml,
} from "@/templates/pdfTemplates";
import {createPdfFromHtml} from "@/utils/pdf";

type AnalyzeJobPayload = {
    url: string;
    extractedContent: string;
};

export const jobPhaseAtom = atom<JobPhase>("idle");
export const sheetVisibleAtom = atom(false);
export const currentJobUrlAtom = atom<string>("");
export const jobAnalysisAtom = atom<JobAnalysis | null>(null);
export const jobDocumentsAtom = atom<JobDocument[]>([]);

export const analyzeJobAtom = atom(
    null,
    async (_get, set, payload: AnalyzeJobPayload | string) => {
        const url = typeof payload === "string" ? payload : payload.url;
        const extractedContent =
            typeof payload === "string" ? "" : payload.extractedContent;
        const userResumeData = await _get(userResumeDataAtom);

        set(jobPhaseAtom, "analyzing");
        set(sheetVisibleAtom, true);
        set(currentJobUrlAtom, url);

        const aiAnalysis = await analyzeJobWithDeepSeek({
            url,
            extractedContent,
            userProfile: userResumeData?.profile,
        });
        set(jobAnalysisAtom, aiAnalysis);
        set(jobPhaseAtom, "analyzed");
    }
);

export const generateDocumentsAtom = atom(null, async (get, set) => {
    const analysis = get(jobAnalysisAtom);
    if (!analysis) return;

    const userResumeData = await get(userResumeDataAtom);
    const url = get(currentJobUrlAtom);

    const slugCompany = analysis.company.replace(/\s+/g, "").slice(0, 8);

    const docs: JobDocument[] = [
        {
            id: "resume",
            name: `Resume_${slugCompany}`,
            type: "resume",
            status: "generating",
            subtitle: "ATS Optimized · Skills Added",
        },
        {
            id: "cover-letter",
            name: `CoverLetter_${slugCompany}`,
            type: "cover-letter",
            status: "generating",
            subtitle: `Personalized for ${analysis.company}`,
        },
    ];

    set(jobDocumentsAtom, docs);
    set(jobPhaseAtom, "generating");

    if (!userResumeData) {
        set(
            jobDocumentsAtom,
            docs.map((d) => ({
                ...d,
                status: "error" as const,
                errorMessage:
                    "Complete your resume profile before generating documents.",
            }))
        );
        set(jobPhaseAtom, "generated");
        return;
    }

    try {
        const drafts = await buildDocumentDrafts(analysis, url, userResumeData);

        const resumeLatex = renderResumeLatex(drafts.resume);
        const coverLetterLatex = renderCoverLetterLatex(drafts.coverLetter);

        const resumeHtml = renderResumeHtml(drafts.resume);
        const coverLetterHtml = renderCoverLetterHtml(drafts.coverLetter);

        const [resumePdfUri, coverLetterPdfUri] = await Promise.all([
            createPdfFromHtml(resumeHtml, `Resume_${slugCompany}`),
            createPdfFromHtml(coverLetterHtml, `CoverLetter_${slugCompany}`),
        ]);

        set(jobDocumentsAtom, [
            {
                ...docs[0],
                status: "ready",
                localUri: resumePdfUri,
                latexSource: resumeLatex,
            },
            {
                ...docs[1],
                status: "ready",
                localUri: coverLetterPdfUri,
                latexSource: coverLetterLatex,
            },
        ]);
    } catch {
        set(
            jobDocumentsAtom,
            docs.map((d) => ({
                ...d,
                status: "error" as const,
                errorMessage: "Could not generate document. Try again.",
            }))
        );
    }

    set(jobPhaseAtom, "generated");
});

export const resetJobAtom = atom(null, (_get, set) => {
    set(jobPhaseAtom, "idle");
    set(sheetVisibleAtom, false);
    set(currentJobUrlAtom, "");
    set(jobAnalysisAtom, null);
    set(jobDocumentsAtom, []);
});
