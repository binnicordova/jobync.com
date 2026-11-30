import {useAtomValue, useSetAtom} from "jotai";
import {useRef, useState} from "react";
import {hybridInference} from "@/ai";
import {extractCandidateProfile} from "@/career/application/extractCandidateProfile";
import {importResumeFromPdf} from "@/career/application/importResumeFromPdf";
import {pickResumeFile} from "@/career/infrastructure/pickResumeFile";
import {readPdfText} from "@/career/infrastructure/readPdfText";
import {saveUserResumeDataAtom, userHasResumeProfileAtom} from "@/stores/user";
import {aiErrorMessage} from "@/utils/aiErrorMessage";
import {notify} from "@/utils/notify";
import {resumeImportMessage} from "@/utils/resumeImportMessage";

/** What the sheet shows while it works; null when it's waiting for the user. */
export type ResumeSetupStep = "reading-pdf" | "building-profile" | null;

/**
 * The analysis compares a posting with your profile, so the first Analyze
 * asks for your resume PDF, reads it on the device, builds the profile, then
 * continues with the action that was waiting. Shared by the native browser
 * and the web screen.
 */
export const useResumeProfileGate = () => {
    const hasResumeProfile = useAtomValue(userHasResumeProfileAtom);
    const saveUserResumeData = useSetAtom(saveUserResumeDataAtom);
    const [visible, setVisible] = useState(false);
    const [step, setStep] = useState<ResumeSetupStep>(null);
    const pendingRef = useRef<(() => void) | null>(null);

    const requireProfile = (then: () => void) => {
        if (hasResumeProfile) {
            then();
            return;
        }
        pendingRef.current = then;
        setVisible(true);
    };

    const onPickResume = async () => {
        if (step) return;
        // Inside the tap: Chrome only starts its model download from a gesture,
        // and the autopilot that follows this import runs on that model.
        hybridInference.prepareOnDevice();

        let resume: Awaited<ReturnType<typeof importResumeFromPdf>>;
        try {
            resume = await importResumeFromPdf({
                pickFile: pickResumeFile,
                readPdfText,
                onFileSelected: () => setStep("reading-pdf"),
            });
        } catch (error) {
            setStep(null);
            console.error("Resume PDF import failed", error);
            const message = resumeImportMessage(error);
            if (message) notify("Couldn't read your resume", message);
            return;
        }
        if (!resume) return;

        try {
            setStep("building-profile");
            const profile = await extractCandidateProfile(resume.text);
            saveUserResumeData({
                resumeText: resume.text,
                profile,
                updatedAt: Date.now(),
            });
            setVisible(false);
            const next = pendingRef.current;
            pendingRef.current = null;
            next?.();
        } catch (error) {
            console.error("Building the profile failed", error);
            notify("Couldn't build your profile", aiErrorMessage(error));
        } finally {
            setStep(null);
        }
    };

    /** Dismisses the sheet and drops the action that was waiting on it. */
    const onClose = () => {
        pendingRef.current = null;
        setVisible(false);
    };

    return {
        requireProfile,
        sheetProps: {visible, step, onPickResume, onClose},
    };
};
