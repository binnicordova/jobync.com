import {atom} from "jotai";
import {triageJobPosting} from "@/career/application/triageJobPosting";
import {postingKey} from "@/career/domain/autoTriage";
import type {JobAnalysis, JobDocument, JobPhase} from "@/models/job";
import {
    buildDocumentDrafts,
    buildFallbackDrafts,
} from "@/services/documentDrafts";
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

/** Verdicts from automatic on-device triage, by posting (see postingKey). */
export const triageCacheAtom = atom<Readonly<Record<string, JobAnalysis>>>({});

/**
 * Checks a posting on the device without opening anything. Never uses the
 * cloud and never throws: a missed automatic check just means the user taps
 * Analyze as before.
 */
export const autoTriageJobAtom = atom(
    null,
    async (get, set, payload: AnalyzeJobPayload) => {
        const key = postingKey(payload.url);
        if (get(triageCacheAtom)[key]) return;
        const userResumeData = await get(userResumeDataAtom);
        if (!userResumeData) return;
        try {
            const analysis = await triageJobPosting(
                {
                    url: payload.url,
                    jobText: payload.extractedContent,
                    profile: userResumeData.profile,
                },
                "automatic"
            );
            set(triageCacheAtom, {...get(triageCacheAtom), [key]: analysis});
        } catch (error) {
            console.log("[AutoTriage] skipped:", String(error));
        }
    }
);

export const analyzeJobAtom = atom(
    null,
    async (_get, set, payload: AnalyzeJobPayload | string) => {
        const url = typeof payload === "string" ? payload : payload.url;
        const extractedContent =
            typeof payload === "string" ? "" : payload.extractedContent;

        set(sheetVisibleAtom, true);
        set(currentJobUrlAtom, url);

        // Already checked on the device while browsing: show it, no new call.
        const cached = _get(triageCacheAtom)[postingKey(url)];
        if (cached) {
            set(jobAnalysisAtom, cached);
            set(jobPhaseAtom, "analyzed");
            return;
        }

        const userResumeData = await _get(userResumeDataAtom);
        set(jobPhaseAtom, "analyzing");

        try {
            const analysis = await triageJobPosting({
                url,
                jobText: extractedContent,
                profile: userResumeData?.profile,
            });
            set(jobAnalysisAtom, analysis);
            set(triageCacheAtom, {
                ..._get(triageCacheAtom),
                [postingKey(url)]: analysis,
            });
            set(jobPhaseAtom, "analyzed");
        } catch (error) {
            // Return to the browser state; the caller shows the error.
            set(jobPhaseAtom, "idle");
            set(sheetVisibleAtom, false);
            throw error;
        }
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
            subtitle: "Tailoring to this role…",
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
        const tailored = await buildDocumentDrafts(
            analysis,
            url,
            userResumeData
        );
        const drafts =
            tailored?.drafts ?? buildFallbackDrafts(analysis, userResumeData);
        const coverage = tailored?.coverage;
        const coverageTotal = coverage
            ? coverage.covered.length + coverage.uncovered.length
            : 0;
        const resumeSubtitle = !tailored
            ? "Your profile as-is · tailoring unavailable offline"
            : coverageTotal > 0
              ? `Features ${coverage?.covered.length} of ${coverageTotal} job skills you have`
              : "Tailored to this role";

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
                subtitle: resumeSubtitle,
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
