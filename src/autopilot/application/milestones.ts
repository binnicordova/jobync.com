import type {Application} from "../domain/application";
import {type Situation, situationOf} from "../domain/situation";
import type {ScoutEvent} from "./scoutRun";

/**
 * What just happened in a live run, as a transition rather than a state.
 * Built only from events a run emits, so applications read back from storage
 * never look like news, and a status emitted twice (a letter recorded while
 * drafting, say) happens once.
 */
export type Milestone =
    | {
          readonly type: "judged";
          readonly id: string;
          readonly subject: string;
          readonly company: string;
          readonly fit: "match" | "stretch" | "pass";
          readonly matchPercentage?: number;
          /** Lines in the posting addressed to the AI, removed before judging. */
          readonly guardedLines: number;
      }
    | {
          readonly type: "sent";
          readonly id: string;
          readonly subject: string;
          readonly company: string;
      }
    | {
          readonly type: "handed-over";
          readonly id: string;
          readonly subject: string;
          readonly company: string;
          readonly situation: Situation;
      }
    | {readonly type: "failed"; readonly id?: string; readonly subject?: string}
    | {
          readonly type: "asked";
          readonly id: string;
          /** Questions the person hasn't been asked before. */
          readonly newQuestions: number;
      }
    | {readonly type: "code-requested"; readonly id: string};

export type MilestoneContext = {
    /** The application as it was before this event, if it was known. */
    readonly previous?: Application;
    /** Question keys already waiting for the person. */
    readonly waitingKeys: ReadonlySet<string>;
};

export const subjectOf = (application: Application): string =>
    `${application.posting.title} at ${application.posting.company}`;

const fromApplication = (
    next: Application,
    previous: Application | undefined
): readonly Milestone[] => {
    if (previous?.status === next.status) return [];
    const subject = subjectOf(next);
    const company = next.posting.company;
    if (
        previous?.status === "reading" &&
        (next.status === "drafting" || next.status === "passed")
    ) {
        return [
            {
                type: "judged",
                id: next.id,
                subject,
                company,
                fit:
                    next.status === "passed"
                        ? "pass"
                        : next.verdict === "stretch"
                          ? "stretch"
                          : "match",
                matchPercentage: next.matchPercentage,
                guardedLines: next.suspiciousLines ?? 0,
            },
        ];
    }
    switch (next.status) {
        case "sent":
            return [{type: "sent", id: next.id, subject, company}];
        case "needs-you":
            return [
                {
                    type: "handed-over",
                    id: next.id,
                    subject,
                    company,
                    situation: situationOf(next),
                },
            ];
        case "failed":
            return [{type: "failed", id: next.id, subject}];
        default:
            return [];
    }
};

export const milestonesOf = (
    event: ScoutEvent,
    context: MilestoneContext
): readonly Milestone[] => {
    switch (event.type) {
        case "phase":
            return event.phase === "failed" ? [{type: "failed"}] : [];
        case "application":
            return fromApplication(event.application, context.previous);
        case "questions": {
            const newQuestions = event.questions.filter(
                (question) => !context.waitingKeys.has(question.key)
            ).length;
            return newQuestions > 0
                ? [{type: "asked", id: event.id, newQuestions}]
                : [];
        }
        case "code-needed":
            return [{type: "code-requested", id: event.id}];
        default:
            return [];
    }
};
