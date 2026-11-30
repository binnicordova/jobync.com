/**
 * The companion's language. A *watch* is what he holds while the app is in
 * a state; a *cue* is a one-off reaction to something that just happened.
 * What he shows, his *pose*, is the active cue, or else the watch.
 *
 * Nothing here knows about the autopilot, React or storage: the application
 * layer translates the autopilot's facts into these words.
 */

/** What the app is doing, as far as the companion cares. */
export type Activity = "searching" | "reading" | "resting";

export type Watch = "beg" | "sniff-air" | "sniff-trail" | "sleep" | "rest";

export type CueKind =
    | "beg"
    | "bay"
    | "wag"
    | "growl"
    | "point"
    | "shake"
    | "fetch"
    | "walk-past"
    | "notice";

export type Pose = Watch | CueKind;

export type WatchInput = {
    readonly activity: Activity;
    /** Questions only the person can answer, waiting now. */
    readonly asks: number;
    /** A form waits for a security code. */
    readonly codeWait: boolean;
    /** Applications left this week. */
    readonly budgetLeft: number;
};

/** What he holds while nothing new is happening. Begging comes first: it is the one thing that blocks the work. */
export const deriveWatch = (input: WatchInput): Watch => {
    if (input.asks > 0 || input.codeWait) return "beg";
    if (input.activity === "searching") return "sniff-air";
    if (input.activity === "reading") return "sniff-trail";
    if (input.budgetLeft <= 0) return "sleep";
    return "rest";
};

export const poseOf = (watch: Watch, cue: {readonly kind: CueKind} | null) =>
    cue?.kind ?? watch;

/** Poses that mean work in progress: a bloodhound on a scent can't be distracted. */
export const isWorking = (pose: Pose): boolean =>
    pose === "sniff-air" ||
    pose === "sniff-trail" ||
    pose === "point" ||
    pose === "walk-past";

type Describe = {
    readonly name: string;
    readonly subject?: string;
    readonly asks?: number;
    readonly codeWait?: boolean;
};

/** What a screen reader says he is doing: the same facts the pose shows. */
export const describePose = (pose: Pose, context: Describe): string => {
    const {name, subject} = context;
    switch (pose) {
        case "rest":
            return `${name} is resting.`;
        case "sleep":
            return `${name} is asleep. This week's applications are spent.`;
        case "sniff-air":
            return `${name} is sniffing out openings that fit your resume.`;
        case "sniff-trail":
            return `${name} is reading ${subject ?? "a posting"}.`;
        case "beg":
            if (context.codeWait) {
                return `${name} is waiting for a security code.`;
            }
            return context.asks && context.asks > 1
                ? `${name} needs ${context.asks} answers only you can give.`
                : `${name} needs an answer only you can give.`;
        case "bay":
            return `${name} bays: ${subject ?? "an application"} was sent.`;
        case "wag":
            return `${name} wags: ${subject ?? "an application"} was sent.`;
        case "growl":
            return `${name} growls: ${subject ?? "this posting"} had lines aimed at AI, removed before judging.`;
        case "point":
            return `${name} points at ${subject ?? "a good fit"}.`;
        case "shake":
            return `${name} shakes it off: something failed.`;
        case "fetch":
            return `${name} brought you ${subject ?? "an application"}, filled and ready.`;
        case "walk-past":
            return `${name} walked past ${subject ?? "a posting"}.`;
        case "notice":
            return `${name} sniffs the new page.`;
    }
};

/** What a tap asks for. "greet" has nothing to act on: he only tilts his head. */
export type TapIntent = "open" | "answer" | "code" | "greet";

/** A tap does what the pose is about. */
export const tapIntentOf = (
    pose: Pose,
    context: {
        readonly subjectId?: string;
        readonly asks: number;
        readonly codeWait: boolean;
    }
): TapIntent => {
    if (
        context.subjectId &&
        (pose === "point" ||
            pose === "fetch" ||
            pose === "bay" ||
            pose === "wag" ||
            pose === "growl" ||
            pose === "walk-past")
    ) {
        return "open";
    }
    if (pose === "beg") {
        if (context.codeWait) return "code";
        if (context.asks > 0) return "answer";
    }
    return "greet";
};
