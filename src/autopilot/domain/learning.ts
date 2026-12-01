/**
 * Aroo's brain learning from what employers answer. Every sent application
 * is a lesson once its reply arrives (or once it has gone quiet): the role,
 * the seniority, the employer, the job board and remote or on-site work all
 * move toward what got interviews and away from what got a no.
 *
 * The lessons only reorder postings that already fit. They never let in a
 * posting the plan, the location or the person's work rights keep out, and
 * their pull is capped, so one lucky reply can't take over the search.
 */
import type {Application} from "./application";
import type {ReplyKind} from "./employerReply";
import {isRemote, roleWords} from "./searchPlan";

/** How much each answer teaches. Silence is the most common answer and the weakest one. */
export const SIGNAL: Readonly<Record<ReplyKind | "silence", number>> = {
    offer: 3,
    interview: 2,
    "next-step": 1.5,
    declined: -1,
    silence: -0.3,
};

/** After this long with no answer, the application counts as a quiet no. */
export const SILENCE_AFTER_MS = 21 * 24 * 60 * 60 * 1000;

/** Pretend every trait was seen this many more times with no signal: one reply can't decide alone. */
const PRIOR = 2;

/** The most the lessons can move a posting's score (titles count up to 0.6). */
export const MAX_BOOST = 0.2;

export type Level =
    | "intern"
    | "junior"
    | "mid"
    | "senior"
    | "staff"
    | "lead"
    | "manager";

const LEVELS: ReadonlyArray<[Level, RegExp]> = [
    ["intern", /\b(intern|internship|co-?op)\b/i],
    [
        "junior",
        /\b(junior|jr\.?|entry[- ]level|graduate|new grad|associate)\b/i,
    ],
    ["manager", /\b(manager|head of|director|vp)\b/i],
    ["lead", /\b(lead|tech lead|team lead)\b/i],
    ["staff", /\b(staff|principal|distinguished|architect)\b/i],
    ["senior", /\b(senior|sr\.?|iii|iv)\b/i],
];

/** The seniority a title asks for; "mid" when it names none. */
export const levelOf = (title: string): Level =>
    LEVELS.find(([, pattern]) => pattern.test(title))?.[0] ?? "mid";

type Traits = {
    readonly roles: readonly string[];
    readonly level: Level;
    readonly company: string;
    readonly board: string;
    readonly remote: "remote" | "on-site";
};

const traitsOf = (posting: {
    title: string;
    company: string;
    board: string;
    location: string;
}): Traits => ({
    roles: [...new Set(roleWords(posting.title))],
    level: levelOf(posting.title),
    company: posting.company.toLowerCase().trim(),
    board: posting.board,
    remote: isRemote(posting) ? "remote" : "on-site",
});

export type Lesson = {readonly weight: number; readonly seen: number};
type Tally = Record<string, Lesson>;

export type Lessons = {
    readonly roles: Tally;
    readonly levels: Tally;
    readonly companies: Tally;
    readonly boards: Tally;
    readonly remote: Tally;
    /** Applications that taught something: an answer, or a long silence. */
    readonly lessons: number;
    /** Answers that moved forward: offers, interviews, tests. */
    readonly forward: number;
};

export const NO_LESSONS: Lessons = {
    roles: {},
    levels: {},
    companies: {},
    boards: {},
    remote: {},
    lessons: 0,
    forward: 0,
};

/** What one application's outcome is worth, or null while it's too early to say. */
export const signalOf = (app: Application, now: number): number | null => {
    if (app.status !== "sent") return null;
    if (app.reply) return SIGNAL[app.reply.kind];
    if (app.sentAt !== undefined && now - app.sentAt >= SILENCE_AFTER_MS) {
        return SIGNAL.silence;
    }
    return null;
};

type Sums = Record<string, {sum: number; seen: number}>;
const add = (sums: Sums, key: string, signal: number) => {
    const current = sums[key] ?? {sum: 0, seen: 0};
    sums[key] = {sum: current.sum + signal, seen: current.seen + 1};
};
const settle = (sums: Sums): Tally =>
    Object.fromEntries(
        Object.entries(sums).map(([key, {sum, seen}]) => [
            key,
            {weight: sum / (seen + PRIOR), seen},
        ])
    );

/** Everything the replies so far teach, from the applications on the phone. */
export const learn = (
    applications: readonly Application[],
    now = Date.now()
): Lessons => {
    const roles: Sums = {};
    const levels: Sums = {};
    const companies: Sums = {};
    const boards: Sums = {};
    const remote: Sums = {};
    let lessons = 0;
    let forward = 0;
    for (const app of applications) {
        const signal = signalOf(app, now);
        if (signal === null) continue;
        lessons += 1;
        if (signal > 0) forward += 1;
        const traits = traitsOf(app.posting);
        // A title's words share one lesson, so long titles don't weigh more.
        for (const role of traits.roles) {
            add(roles, role, (signal / Math.max(1, traits.roles.length)) * 2);
        }
        add(levels, traits.level, signal);
        add(companies, traits.company, signal);
        add(boards, traits.board, signal);
        add(remote, traits.remote, signal);
    }
    return {
        roles: settle(roles),
        levels: settle(levels),
        companies: settle(companies),
        boards: settle(boards),
        remote: settle(remote),
        lessons,
        forward,
    };
};

const weightOf = (tally: Tally, key: string) => tally[key]?.weight ?? 0;

/**
 * How much the lessons move a new posting, between -MAX_BOOST and
 * +MAX_BOOST. Nothing learned yet means exactly zero.
 */
export const boostFor = (
    lessons: Lessons,
    posting: {title: string; company: string; board: string; location: string}
): number => {
    if (lessons.lessons === 0) return 0;
    const traits = traitsOf(posting);
    const roleWeights = traits.roles
        .map((role) => lessons.roles[role]?.weight)
        .filter((weight): weight is number => weight !== undefined);
    const role = roleWeights.length
        ? roleWeights.reduce((a, b) => a + b, 0) / roleWeights.length
        : 0;
    const raw =
        role * 0.08 +
        weightOf(lessons.levels, traits.level) * 0.06 +
        weightOf(lessons.companies, traits.company) * 0.05 +
        weightOf(lessons.boards, traits.board) * 0.02 +
        weightOf(lessons.remote, traits.remote) * 0.03;
    return Math.max(-MAX_BOOST, Math.min(MAX_BOOST, raw));
};
