import type {HandoffReason} from "@/autopilot/domain/application";
import type {ReplyKind} from "@/autopilot/domain/employerReply";
import type {Situation} from "@/autopilot/domain/situation";
import {TINT} from "@/theme/colors";

/** How each situation looks in the autopilot queue (chip label and colour). */
export const SITUATION_DISPLAY: Record<
    Situation,
    {readonly label: string; readonly color: string}
> = {
    queued: {label: "Queued", color: "#64748b"},
    // His work in progress takes his tint, the colour of what you press.
    reading: {label: "Reading", color: TINT},
    drafting: {label: "Writing", color: "#7c3aed"},
    submitting: {label: "Sending", color: "#0891b2"},
    // Green means one thing: the employer confirmed it, and he bayed.
    sent: {label: "Sent", color: "#15803d"},
    rehearsed: {label: "Not sent", color: "#94a3b8"},
    "ready-elsewhere": {label: "Needs you", color: "#b45309"},
    "send-again": {label: "Tap to send again", color: "#b45309"},
    "finish-there": {label: "Tap to finish", color: TINT},
    // It may have gone through: never offered as "send again" (duplicates).
    "check-email": {label: "Check email", color: "#0891b2"},
    "needs-answers": {label: "Needs you", color: "#b45309"},
    "needs-you": {label: "Needs you", color: "#b45309"},
    "not-sent": {label: "Not sent", color: "#94a3b8"},
    "passed-over": {label: "Passed over", color: "#94a3b8"},
    failed: {label: "Failed", color: "#dc2626"},
};

/**
 * Why an application waits, in a few words. The full sentence stays on the
 * application for screen readers and the form itself shows the rest.
 */
/** What the employer answered, in the trail log's words. */
export const REPLY_LABEL: Record<ReplyKind, string> = {
    offer: "Offer",
    interview: "Interview invite",
    "next-step": "Assessment",
    declined: "Declined",
};

export const HANDOFF_SHORT: Record<HandoffReason, string> = {
    eligibility: "Not eligible",
    captcha: "Human check on the form",
    login: "Needs a sign-in",
    questions: "Needs your answers",
    "no-form": "No form found",
    stretch: "Your call",
    budget: "Weekly limit reached",
    platform: "Send from your phone",
    unconfirmed: "Check your email",
    finish: "Check the form",
    code: "Code expired",
    rehearsal: "Rehearsal build",
};
