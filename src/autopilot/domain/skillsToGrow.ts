import type {Application} from "./application";

/**
 * Skills to grow: what recent postings ask for that the resume doesn't show,
 * counted across them, each with one posting's own sentence. A fact to read
 * in the trail log, never a reminder: no streaks, no nagging.
 */
export type SkillToGrow = {
    /** The skill in a few words, as the fit verdict named it. */
    readonly skill: string;
    /** One posting's own sentence asking for it, checked against its text. */
    readonly quote: string;
    /** How many recent judged postings ask for it. */
    readonly postings: number;
};

/** How far back to look: the most recently judged postings. */
export const RECENT_JUDGED = 30;

/** One posting asking is a detail; two or more is a pattern. */
export const MIN_POSTINGS = 2;

/** Words that say how much of a skill, not which one. */
const FILLER = new Set([
    "a",
    "an",
    "and",
    "or",
    "the",
    "of",
    "in",
    "with",
    "using",
    "on",
    "hands",
    "experience",
    "experienced",
    "knowledge",
    "proficiency",
    "proficient",
    "familiarity",
    "familiar",
    "expertise",
    "understanding",
    "background",
    "working",
    "strong",
    "solid",
    "deep",
    "proven",
    "professional",
    "practical",
    "skill",
    "skills",
    "year",
    "years",
    "yrs",
    "plus",
]);

/**
 * One key for the ways a model names the same skill: "Kubernetes
 * experience", "Experience with Kubernetes" and "3+ years of Kubernetes"
 * are one skill.
 */
export const skillKey = (text: string): string =>
    text
        .toLowerCase()
        .split(/[^a-z0-9+#.]+/)
        .map((word) => word.replace(/^\.+|\.+$/g, ""))
        .filter((word) => word && !FILLER.has(word) && !/^\d+\+?$/.test(word))
        .sort()
        .join(" ");

/**
 * Only postings judged worth sending (apply or stretch) count. Their
 * evidence is all missing skills, because a posting with a dealbreaker is
 * always a skip (reconcileVerdict); skips and gate failures (a work status,
 * a language) stay out, so a dealbreaker never reads as a skill to learn.
 */
const judgedWorthSending = (app: Application) =>
    app.verdict === "apply" || app.verdict === "stretch";

/**
 * The skills recent postings ask for most, most asked first, ties to the
 * more recent. Each posting counts once per skill, and a skill counts only
 * where the posting's own words back it.
 */
export const skillsToGrow = (
    applications: readonly Application[],
    limit = 3
): SkillToGrow[] => {
    const recent = applications
        .filter(judgedWorthSending)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, RECENT_JUDGED);
    const found = new Map<
        string,
        {skill: string; quote: string; postings: number; order: number}
    >();
    for (const app of recent) {
        const counted = new Set<string>();
        for (const claim of app.evidence ?? []) {
            if (!claim.quote) continue;
            const key = skillKey(claim.text);
            if (!key) continue;
            const seen = found.get(key);
            if (!seen) {
                // The most recent posting's sentence is the one kept.
                found.set(key, {
                    skill: claim.text,
                    quote: claim.quote,
                    postings: 1,
                    order: found.size,
                });
            } else {
                if (!counted.has(key)) seen.postings += 1;
                // The shortest name reads best: "Kubernetes" over "3+ years of Kubernetes".
                if (claim.text.length < seen.skill.length) {
                    seen.skill = claim.text;
                }
            }
            counted.add(key);
        }
    }
    return [...found.values()]
        .filter((item) => item.postings >= MIN_POSTINGS)
        .sort((a, b) => b.postings - a.postings || a.order - b.order)
        .slice(0, limit)
        .map(({skill, quote, postings}) => ({skill, quote, postings}));
};
