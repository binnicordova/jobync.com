import {useAtom} from "jotai";
import {useCallback, useEffect, useRef} from "react";
import {withReplies} from "@/autopilot/domain/employerReply";
import {useAppPresence} from "@/hooks/useAppPresence";
import {applicationsAtom, repliesReadUntilAtom} from "@/stores/autopilotStore";
import {VerificationCodes} from "../../modules/verification-codes";

type Heard = (kind: "interview" | "offer", company: string, at: number) => void;

/**
 * Reads what employers answered (Android, with notification access) each time
 * the app comes to the front: the verdict goes onto the application, the
 * reply's text is deleted from the phone's store, and the next run ranks
 * postings with what the answers taught (learning.ts). Elsewhere it does
 * nothing.
 */
export const useEmployerReplies = (heard?: Heard) => {
    const [applications, setApplications] = useAtom(applicationsAtom);
    // Stored atoms can hand an updater a promise: read the latest by hand.
    const applicationsRef = useRef(applications);
    applicationsRef.current = applications;
    const [readUntil, setReadUntil] = useAtom(repliesReadUntilAtom);
    const readUntilRef = useRef(readUntil);
    readUntilRef.current = readUntil;
    const heardRef = useRef(heard);
    heardRef.current = heard;

    const read = useCallback(() => {
        const codes = VerificationCodes;
        if (!codes?.replies || !codes.hasAccess()) return;
        const notifications = codes.replies(readUntilRef.current + 1);
        if (notifications.length === 0) return;
        const until = Math.max(...notifications.map((item) => item.postedAt));
        const {applications: next, read: replies} = withReplies(
            applicationsRef.current,
            notifications
        );
        if (replies.length > 0) {
            applicationsRef.current = next;
            void setApplications(next);
        }
        for (const {reply, company} of replies) {
            if (reply.kind === "interview" || reply.kind === "offer") {
                heardRef.current?.(reply.kind, company, reply.at);
            }
        }
        // Only the verdicts stay; the texts are gone from the phone.
        codes.forgetReplies?.(until);
        readUntilRef.current = until;
        void setReadUntil(until);
    }, [setApplications, setReadUntil]);

    // biome-ignore lint/correctness/useExhaustiveDependencies: read once when the den opens; later reads come with the app's return
    useEffect(read, []);
    useAppPresence(read);
};
