import type {Milestone} from "@/autopilot/application/milestones";
import type {RunPhase} from "@/autopilot/application/scoutRun";
import {isHandedOver} from "@/autopilot/domain/situation";
import type {CueRequest} from "../domain/cue";
import type {Activity} from "../domain/pose";
import type {TrailEvent} from "../domain/story";

/**
 * The one place the companion reads the autopilot's words and says them in
 * its own. Everything else in the companion stays free of the autopilot.
 */

export const activityOf = (phase: RunPhase | "idle"): Activity => {
    switch (phase) {
        case "planning":
        case "discovering":
            return "searching";
        case "reading":
            return "reading";
        default:
            return "resting";
    }
};

export const cuesOf = (milestone: Milestone): readonly CueRequest[] => {
    switch (milestone.type) {
        case "judged": {
            const about = {subject: milestone.subject, subjectId: milestone.id};
            // Lines aimed at the AI matter more than the verdict that followed.
            if (milestone.guardedLines > 0) return [{kind: "growl", ...about}];
            return [
                {
                    kind: milestone.fit === "pass" ? "walk-past" : "point",
                    ...about,
                },
            ];
        }
        case "sent":
            return [
                {
                    kind: "bay",
                    subject: milestone.subject,
                    subjectId: milestone.id,
                },
            ];
        // A rehearsal shows the fetch, so a test build can be watched, but
        // it never enters his story: nothing was sent.
        case "handed-over":
            return isHandedOver(milestone.situation) ||
                milestone.situation === "rehearsed"
                ? [
                      {
                          kind: "fetch",
                          subject: milestone.subject,
                          subjectId: milestone.id,
                      },
                  ]
                : [];
        case "failed":
            return [{kind: "shake", subject: milestone.subject}];
        case "asked":
        case "code-requested":
            return [{kind: "beg"}];
    }
};

/** The same milestone, as a line in his trail log. */
export const trailEventOf = (milestone: Milestone): TrailEvent | null => {
    switch (milestone.type) {
        case "judged":
            return {
                kind: "read",
                company: milestone.company,
                outcome: milestone.fit === "pass" ? "walked-past" : "pointed",
                guarded: milestone.guardedLines > 0,
            };
        case "sent":
            return {kind: "sent", company: milestone.company};
        case "handed-over":
            return isHandedOver(milestone.situation)
                ? {kind: "brought", company: milestone.company}
                : null;
        case "failed":
            // A run that failed as a whole isn't a posting he lost.
            return milestone.id ? {kind: "lost"} : null;
        case "asked":
            return {kind: "asked", count: milestone.newQuestions};
        case "code-requested":
            return null;
    }
};
