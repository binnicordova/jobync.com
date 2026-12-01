/**
 * What an employer answered after Aroo sent an application, read from the
 * reply's notification on the phone. Fixed phrases decide, not a model, so
 * the same email always reads the same way and nothing leaves the device.
 * Only the verdict is kept with the application; the email text is not.
 */
import {type Application, recordReply} from "./application";
import {roleWords} from "./searchPlan";
import type {CodeNotification} from "./verificationCode";

/** Strongest first: an offer outranks an interview, which outranks a test. */
export type ReplyKind = "offer" | "interview" | "next-step" | "declined";

export type EmployerReply = {
    readonly kind: ReplyKind;
    /** Epoch ms of the notification. */
    readonly at: number;
};

export type ReplyNotification = CodeNotification;

const OFFER = [
    /\b(pleased|happy|delighted|excited|thrilled) to (formally )?(extend|make) (you )?(an|the|a|our) (formal |written )?offer\b/i,
    /\b(pleased|happy|delighted|excited|thrilled) to offer you (the|a|this) (position|role|job)\b/i,
    /\b(offer letter|job offer|offer of employment|employment offer)\b/i,
    /\bextend(ing)? (you )?an offer\b/i,
    /\boferta (de trabajo|laboral|de empleo)\b/i,
    /\boffre d['’]emploi\b/i,
];

/** A clear no. Checked before the interview words: a rejection often mentions the interview it follows. */
const DECLINED = [
    /\b(decided|chosen|chose|elected) (to )?(move|moving|go|proceed) (forward|ahead) with (other|another|a different) (candidates?|applicants?)\b/i,
    /\b(will|would|won['’]t|are) not be (moving|proceeding|going) (forward|ahead)\b/i,
    /\bnot (to )?(move|moving|proceed|proceeding) (forward|further)\b/i,
    /\bpursue other (candidates|applicants)\b/i,
    /\b(position|role|job) has (now )?been filled\b/i,
    /\bno longer (being )?(considered|under consideration)\b/i,
    /\b(have|has|had) not been selected\b|\b(were|was) not selected\b/i,
    /\bregret to inform\b/i,
    /\b(unable|not able) to offer\b/i,
    /\bno (continuar|avanzar|seguir) con tu (candidatura|postulaci[oó]n|proceso)\b/i,
];

const INTERVIEW = [
    /\b(invite|invitation|inviting|schedule|book|set up|arrange)\b[^.]{0,50}\b(interview|call|chat|conversation|screen|meeting)\b/i,
    /\b(interview|phone screen|recruiter (call|screen))\b[^.]{0,50}\b(availability|available|schedule|slot|times?|invite)\b/i,
    /\bnext steps?\b[^.]{0,60}\b(interview|call|chat|conversation)\b/i,
    /\bwould (like|love) to (speak|talk|chat|connect|meet) with you\b/i,
    /\b(calendly\.com|goodtime\.io|cal\.com)\b/i,
    /\b(entrevista|entrevue|entretien)\b/i,
];

const NEXT_STEP = [
    /\b(coding|technical|online|skills?) (challenge|exercise|assessment|test)\b/i,
    /\btake[- ]home\b/i,
    /\b(hackerrank|codesignal|codility|coderbyte|testgorilla)\b/i,
];

/** "Unfortunately" alone counts only when nothing above matched. */
const WEAK_DECLINED = [
    /\bunfortunately\b/i,
    /\blamentablemente\b/i,
    /\bmalheureusement\b/i,
];

const RECEIVED =
    /\b(thank(s| you) for (applying|your (application|interest))|received your application|application (has been |was )?received)\b/i;

/** The message is about a job application at all. */
const ABOUT_A_JOB =
    /\b(applica\w*|appl(y|ied|ying)|candida\w*|positions?|roles?|opportunit\w*|interview\w*|recruit\w*|hiring|offer|your interest|postulaci[oó]n|entrevista|entrevue)\b/i;

const any = (patterns: readonly RegExp[], text: string) =>
    patterns.some((pattern) => pattern.test(text));

/**
 * What one message says, or null when it isn't an answer worth learning
 * from. "received" is the automatic thank-you: it is not an answer.
 */
export const readReply = (message: string): ReplyKind | "received" | null => {
    if (!ABOUT_A_JOB.test(message)) return null;
    if (any(OFFER, message)) return "offer";
    if (any(DECLINED, message)) return "declined";
    if (any(INTERVIEW, message)) return "interview";
    if (any(NEXT_STEP, message)) return "next-step";
    if (any(WEAK_DECLINED, message)) return "declined";
    if (RECEIVED.test(message)) return "received";
    return null;
};

const LEGAL =
    /\b(inc|llc|ltd|corp|corporation|co|gmbh|plc|technologies|labs|hq)\b\.?/g;

const companyName = (company: string) =>
    company.toLowerCase().replace(LEGAL, " ").replace(/\s+/g, " ").trim();

const mentions = (haystack: string, name: string) => {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(haystack);
};

/** Replies come within months; one older than this belongs to something else. */
export const REPLY_WINDOW_MS = 120 * 24 * 60 * 60 * 1000;

/**
 * The sent application a message answers, or null. The employer has to be
 * named: in the sender or subject for a short or common-word name ("Block",
 * "Alan"), anywhere for a longer one. Among several applications to the same
 * employer, the one whose title the message names wins, else the latest.
 */
export const applicationFor = (
    notification: ReplyNotification,
    applications: readonly Application[]
): Application | null => {
    const head = notification.title.toLowerCase();
    const all = `${notification.title}\n${notification.text}`.toLowerCase();
    const candidates = applications.filter((app) => {
        if (app.status !== "sent" || app.sentAt === undefined) return false;
        const after = notification.postedAt - app.sentAt;
        if (after < -60_000 || after > REPLY_WINDOW_MS) return false;
        const name = companyName(app.posting.company);
        if (name.length < 2) return false;
        return name.length <= 5 ? mentions(head, name) : mentions(all, name);
    });
    if (candidates.length <= 1) return candidates[0] ?? null;
    const titled = candidates
        .map((app) => {
            const words = roleWords(app.posting.title);
            const hits = words.filter((word) => mentions(all, word)).length;
            return {app, share: words.length ? hits / words.length : 0};
        })
        .filter((item) => item.share >= 0.5)
        .sort((a, b) => b.share - a.share);
    if (titled.length > 0) return titled[0].app;
    return [...candidates].sort((a, b) => (b.sentAt ?? 0) - (a.sentAt ?? 0))[0];
};

export type ReadReply = {
    readonly applicationId: string;
    readonly company: string;
    readonly reply: EmployerReply;
};

/** Every answer in a batch of notifications, oldest first, each tied to its application. */
export const readReplies = (
    notifications: readonly ReplyNotification[],
    applications: readonly Application[]
): ReadReply[] =>
    [...notifications]
        .sort((a, b) => a.postedAt - b.postedAt)
        .flatMap((notification) => {
            const kind = readReply(
                `${notification.title}\n${notification.text}`
            );
            if (kind === null || kind === "received") return [];
            const app = applicationFor(notification, applications);
            return app
                ? [
                      {
                          applicationId: app.id,
                          company: app.posting.company,
                          reply: {kind, at: notification.postedAt},
                      },
                  ]
                : [];
        });

/** The applications with every answer in the batch recorded, and what was read. */
export const withReplies = (
    applications: readonly Application[],
    notifications: readonly ReplyNotification[],
    now = Date.now()
): {applications: Application[]; read: ReadReply[]} => {
    const read = readReplies(notifications, applications);
    if (read.length === 0) return {applications: [...applications], read};
    return {
        applications: applications.map((app) =>
            read
                .filter((item) => item.applicationId === app.id)
                .reduce(
                    (current, item) => recordReply(current, item.reply, now),
                    app
                )
        ),
        read,
    };
};
