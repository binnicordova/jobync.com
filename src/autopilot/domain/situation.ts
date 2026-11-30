import type {Application} from "./application";

/**
 * Where an application stands for the person, read once from its status and
 * handoff reason. The queue's chips and counters, the row a tap opens and the
 * companion all read this, so the app never disagrees with itself about
 * whether something waits on the person.
 */
export type Situation =
    | "queued"
    | "reading"
    | "drafting"
    | "submitting"
    | "sent"
    /**
     * A rehearsal build filled everything and stopped before the send, on
     * purpose. Not sent, and never "ready": only "sent" means it went out.
     */
    | "rehearsed"
    /** The web build can't send another site's form; the phone will. */
    | "ready-elsewhere"
    /** A security code didn't arrive in time: send again for a fresh one. */
    | "send-again"
    /** The site turned the automatic send away, or asked for a CAPTCHA. */
    | "finish-there"
    /** Sent, but the page never confirmed it: never sent twice. */
    | "check-email"
    /** Waits for answers only the person can give. */
    | "needs-answers"
    /** Any other handoff (login, no form, budget, a stretch to decide). */
    | "needs-you"
    /** Passed over with the reason in the posting's own words. */
    | "not-sent"
    | "passed-over"
    | "failed";

export const SITUATIONS: readonly Situation[] = [
    "queued",
    "reading",
    "drafting",
    "submitting",
    "sent",
    "rehearsed",
    "ready-elsewhere",
    "send-again",
    "finish-there",
    "check-email",
    "needs-answers",
    "needs-you",
    "not-sent",
    "passed-over",
    "failed",
];

export const situationOf = (application: Application): Situation => {
    const reason = application.handoff?.reason;
    switch (application.status) {
        case "needs-you":
            switch (reason) {
                case "rehearsal":
                    return "rehearsed";
                case "platform":
                    return "ready-elsewhere";
                case "code":
                    return "send-again";
                case "finish":
                case "captcha":
                    return "finish-there";
                case "unconfirmed":
                    return "check-email";
                case "questions":
                    return "needs-answers";
                default:
                    return "needs-you";
            }
        case "passed":
            return reason ? "not-sent" : "passed-over";
        default:
            return application.status;
    }
};

const WAITS_ON_PERSON: ReadonlySet<Situation> = new Set([
    "ready-elsewhere",
    "send-again",
    "finish-there",
    "check-email",
    "needs-answers",
    "needs-you",
]);

/** Something only the person can move on. A rehearsal waits on no one. */
export const waitsOnPerson = (situation: Situation): boolean =>
    WAITS_ON_PERSON.has(situation);

/**
 * A filled application handed to the person to send (or finish) themselves.
 * A rehearsal isn't: nobody is meant to send it.
 */
export const isHandedOver = (situation: Situation): boolean =>
    situation === "ready-elsewhere" || situation === "finish-there";

export type Tally = Readonly<Record<Situation, number>>;

export const tallyOf = (applications: readonly Application[]): Tally => {
    const tally = Object.fromEntries(
        SITUATIONS.map((situation) => [situation, 0])
    ) as Record<Situation, number>;
    for (const application of applications) {
        tally[situationOf(application)] += 1;
    }
    return tally;
};

/** How many applications wait on the person, across every kind of wait. */
export const waitingOnPerson = (tally: Tally): number =>
    SITUATIONS.filter(waitsOnPerson).reduce(
        (sum, situation) => sum + tally[situation],
        0
    );

/**
 * The order the person reads them in: what only they can move first, then
 * what went out, then what is in flight, and what was passed over last.
 */
const ATTENTION: Readonly<Record<Situation, number>> = {
    "needs-answers": 0,
    "send-again": 1,
    "needs-you": 2,
    "finish-there": 3,
    "ready-elsewhere": 4,
    "check-email": 5,
    failed: 6,
    sent: 7,
    submitting: 8,
    drafting: 9,
    reading: 10,
    queued: 11,
    rehearsed: 12,
    "not-sent": 13,
    "passed-over": 14,
};

/** A sorted copy: by attention, then newest first within each kind. */
export const byAttention = (
    applications: readonly Application[]
): Application[] =>
    [...applications].sort(
        (a, b) =>
            ATTENTION[situationOf(a)] - ATTENTION[situationOf(b)] ||
            b.updatedAt - a.updatedAt
    );

/** Something he brought back: anything but a posting he walked past. */
export const isBroughtBack = (application: Application): boolean => {
    const situation = situationOf(application);
    return situation !== "not-sent" && situation !== "passed-over";
};
