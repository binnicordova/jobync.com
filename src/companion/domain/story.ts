/**
 * Aroo's story is told only from what happened. A bloodhound's handler logs
 * every search: the scent it started from, what the dog found, where it lost
 * the trail. Here each run is one such entry, and the firsts (his first point,
 * his first bay) are the chapters of his time with the person.
 *
 * The lines are the product's plain words about him, never words in his
 * mouth, and none of them asks anything of the person: no streaks, no
 * reminders, nothing lost by being away.
 */

/** What a run told him, in the companion's words. */
export type TrailEvent =
    | {
          readonly kind: "read";
          readonly company: string;
          readonly outcome: "pointed" | "walked-past";
          /** The posting carried lines aimed at the AI; he growled. */
          readonly guarded: boolean;
      }
    | {readonly kind: "sent"; readonly company: string}
    | {readonly kind: "brought"; readonly company: string}
    | {readonly kind: "asked"; readonly count: number}
    | {readonly kind: "lost"};

export type FirstKind =
    | "scent"
    | "trail"
    | "point"
    | "bay"
    | "fetch"
    | "answer"
    | "week"
    | "interview"
    | "offer";

export type First = {readonly at: number; readonly company?: string};
export type Firsts = Readonly<Partial<Record<FirstKind, First>>>;

/** One run, from the moment he set off to the moment he came home. */
export type Trail = {
    readonly startedAt: number;
    readonly endedAt: number | null;
    readonly read: number;
    readonly pointed: readonly string[];
    readonly walkedPast: number;
    readonly growled: number;
    readonly sent: readonly string[];
    readonly brought: readonly string[];
    readonly asked: number;
    readonly lost: number;
    /** The firsts that happened on this trail, in order. */
    readonly firsts: readonly FirstKind[];
};

export const startTrail = (now: number): Trail => ({
    startedAt: now,
    endedAt: null,
    read: 0,
    pointed: [],
    walkedPast: 0,
    growled: 0,
    sent: [],
    brought: [],
    asked: 0,
    lost: 0,
    firsts: [],
});

const once = (names: readonly string[], name: string) =>
    names.includes(name) ? names : [...names, name];

export const follow = (trail: Trail, event: TrailEvent): Trail => {
    switch (event.kind) {
        case "read":
            return {
                ...trail,
                read: trail.read + 1,
                pointed:
                    event.outcome === "pointed"
                        ? once(trail.pointed, event.company)
                        : trail.pointed,
                walkedPast:
                    trail.walkedPast +
                    (event.outcome === "walked-past" ? 1 : 0),
                growled: trail.growled + (event.guarded ? 1 : 0),
            };
        case "sent":
            return {...trail, sent: once(trail.sent, event.company)};
        case "brought":
            return {...trail, brought: once(trail.brought, event.company)};
        case "asked":
            return {...trail, asked: trail.asked + event.count};
        case "lost":
            return {...trail, lost: trail.lost + 1};
    }
};

export const endTrail = (trail: Trail, now: number): Trail => ({
    ...trail,
    endedAt: now,
});

/** Which first an event would be, if it hadn't happened yet. */
export const firstKindOf = (event: TrailEvent): FirstKind | null => {
    switch (event.kind) {
        case "read":
            return event.outcome === "pointed" ? "point" : null;
        case "sent":
            return "bay";
        case "brought":
            return "fetch";
        default:
            return null;
    }
};

/** Records a first unless it already happened; the same object when nothing changed. */
export const noteFirst = (
    firsts: Firsts,
    kind: FirstKind,
    first: First
): Firsts => (firsts[kind] ? firsts : {...firsts, [kind]: first});

export const markFirst = (trail: Trail, kind: FirstKind): Trail =>
    trail.firsts.includes(kind)
        ? trail
        : {...trail, firsts: [...trail.firsts, kind]};

const plural = (count: number, one: string, many: string) =>
    `${count} ${count === 1 ? one : many}`;

/** "Linear", "Linear and Vercel", "Linear, Vercel and 2 more". */
export const listOf = (names: readonly string[], max = 2): string => {
    if (names.length <= 1) return names[0] ?? "";
    if (names.length <= max) {
        return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
    }
    return `${names.slice(0, max).join(", ")} and ${names.length - max} more`;
};

/** The trail told back in a few lines, most telling first. */
export const retell = (trail: Trail): readonly string[] => {
    if (trail.read === 0 && trail.lost === 0) {
        return ["He found no new postings that fit your resume."];
    }
    const lines: string[] = [];
    if (trail.read > 0) {
        lines.push(
            `He read ${plural(trail.read, "posting", "postings")}${
                trail.pointed.length > 0
                    ? ` and pointed at ${listOf(trail.pointed)}`
                    : ""
            }.`
        );
    }
    if (trail.sent.length > 0) {
        lines.push(`Sent your application to ${listOf(trail.sent)}.`);
    }
    if (trail.brought.length > 0) {
        lines.push(
            `Brought back the filled ${trail.brought.length === 1 ? "form" : "forms"} for ${listOf(trail.brought)}.`
        );
    }
    if (trail.asked > 0) {
        // Told as it happened: the answer may have come since.
        lines.push(
            `Asked you ${plural(trail.asked, "question", "questions")}.`
        );
    }
    if (trail.walkedPast > 0 || trail.growled > 0) {
        const past =
            trail.walkedPast > 0
                ? `Walked past ${trail.walkedPast} that didn't fit`
                : "";
        const growl =
            trail.growled > 0
                ? `growled at ${trail.growled} with lines aimed at AI`
                : "";
        const sentence = [past, growl].filter(Boolean).join(", and ");
        lines.push(`${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`);
    }
    if (trail.lost > 0) {
        lines.push(
            `Lost the trail on ${plural(trail.lost, "posting", "postings")}.`
        );
    }
    return lines;
};

/** Each first in a few words: what happened, and with whom. */
export const firstLine = (kind: FirstKind, first: First): string => {
    const company = first.company ?? "a company";
    switch (kind) {
        case "scent":
            return "Took your scent";
        case "trail":
            return "First trail";
        case "point":
            return `First match: ${company}`;
        case "bay":
            return `First application sent: ${company}`;
        case "fetch":
            return `First form filled: ${company}`;
        case "answer":
            return "First answer learned";
        case "week":
            return "First full week";
        case "interview":
            return `First interview invite: ${company}`;
        case "offer":
            return `First offer: ${company}`;
    }
};

/** His time with the person, oldest first. */
export const chaptersOf = (
    firsts: Firsts
): readonly {kind: FirstKind; at: number; line: string}[] =>
    (Object.entries(firsts) as [FirstKind, First][])
        .map(([kind, first]) => ({
            kind,
            at: first.at,
            line: firstLine(kind, first),
        }))
        .sort((a, b) => a.at - b.at);

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const ago = (ms: number): string => {
    if (ms < MINUTE) return "just now";
    if (ms < HOUR) return `${Math.floor(ms / MINUTE)} min ago`;
    if (ms < DAY) return `${Math.floor(ms / HOUR)} h ago`;
    const days = Math.floor(ms / DAY);
    return days === 1 ? "yesterday" : `${days} days ago`;
};

const MONTHS = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
];

/** "Nov 30": no Intl needed, the same on every platform. */
export const dayOf = (at: number): string => {
    const date = new Date(at);
    return `${MONTHS[date.getMonth()]} ${date.getDate()}`;
};
