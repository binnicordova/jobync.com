import type {Lead} from "./lead";

/**
 * What to look for, derived from the resume. Organised by function, not by one
 * exact title: the same work is posted as "Mobile Engineer", "React Native
 * Developer" or "Software Engineer, Mobile" (after ai-job-search's
 * search-queries guidance).
 */
export type SearchPlan = {
    /** Job titles the profile could hold, most likely first. */
    readonly roles: readonly string[];
    /** Hard skills worth matching in the posting text. */
    readonly skills: readonly string[];
    /** Places the candidate can work; empty means anywhere. */
    readonly locations: readonly string[];
    readonly remoteOk: boolean;
};

const STOP_WORDS = new Set([
    "and",
    "or",
    "of",
    "the",
    "a",
    "an",
    "in",
    "for",
    "to",
    "with",
    "i",
    "ii",
    "iii",
    "sr",
    "jr",
]);

/** Seniority words don't say what the job is; they decide nothing here. */
const SENIORITY = new Set([
    "senior",
    "junior",
    "lead",
    "staff",
    "principal",
    "intern",
    "associate",
    "head",
    "mid",
]);

const words = (value: string): string[] =>
    value
        .toLowerCase()
        .split(/[^a-z0-9+#.]+/)
        .map((word) => word.replace(/^\.+|\.+$/g, ""))
        .filter(
            (word) =>
                word.length > 1 && !STOP_WORDS.has(word) && !SENIORITY.has(word)
        );

const includesWord = (haystack: string, needle: string) => {
    const escaped = needle.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(haystack);
};

/** The words that say what a job is: no stop words, no seniority. */
export const roleWords = (value: string): string[] => words(value);

export const isRemote = (lead: Pick<Lead, "location" | "title">) =>
    /\bremote\b|\banywhere\b/i.test(`${lead.location} ${lead.title}`);

/** How strongly a title says "this is one of the plan's roles", 0 to 1. */
export const titleMatch = (plan: SearchPlan, title: string): number => {
    const titleWords = new Set(words(title));
    let best = 0;
    for (const role of plan.roles) {
        const roleWords = words(role);
        if (roleWords.length === 0) continue;
        const hits = roleWords.filter((word) => titleWords.has(word)).length;
        best = Math.max(best, hits / roleWords.length);
    }
    return best;
};

/** Share of the plan's skills that the posting names, 0 to 1. */
export const skillMatch = (plan: SearchPlan, text: string): number => {
    if (plan.skills.length === 0) return 0;
    const lower = text.toLowerCase();
    const hits = plan.skills.filter((skill) => includesWord(lower, skill));
    return hits.length / plan.skills.length;
};

export const locationFits = (plan: SearchPlan, lead: Lead): boolean => {
    if (plan.locations.length === 0) return true;
    if (plan.remoteOk && isRemote(lead)) return true;
    const where = lead.location.toLowerCase();
    return plan.locations.some((place) =>
        words(place).some((word) => where.includes(word))
    );
};

export type RankedLead = {readonly lead: Lead; readonly score: number};

/**
 * The cheap, deterministic first pass: which postings deserve a model's time.
 * A lead needs a title that matches a role (at least half its words) and a
 * location the candidate can work in. Identical roles posted in many cities
 * count once.
 */
/** Applications to one company in a single run. */
export const MAX_PER_COMPANY = 2;

/** Whether the person can truthfully apply where a posting is. */
export type Reach = (lead: Lead) => "yes" | "no" | "unknown";

export const rankLeads = (
    plan: SearchPlan,
    leads: readonly Lead[],
    limit: number,
    now = Date.now(),
    reach: Reach = () => "unknown",
    /** What replies taught (see learning.ts): reorders fits, never admits a misfit. */
    boost: (lead: Lead) => number = () => 0
): RankedLead[] => {
    const ranked = leads
        .filter((lead) => locationFits(plan, lead))
        // A posting in a country they can't work in is never worth a read.
        .filter((lead) => reach(lead) !== "no")
        .map((lead) => {
            const title = titleMatch(plan, lead.title);
            const skills = skillMatch(plan, lead.text);
            const ageDays = lead.postedAt
                ? (now - lead.postedAt) / 86_400_000
                : 30;
            const freshness = ageDays <= 14 ? 0.1 : ageDays <= 45 ? 0.05 : 0;
            // Places they can work in (home, a region that includes it,
            // anywhere) come first: those applications can actually go out.
            const reachable = reach(lead) === "yes" ? 0.15 : 0;
            return {
                lead,
                title,
                score:
                    title * 0.6 +
                    skills * 0.3 +
                    freshness +
                    reachable +
                    boost(lead),
            };
        })
        .filter((item) => item.title >= 0.5)
        .sort((a, b) => b.score - a.score);

    const seenRole = new Set<string>();
    const perCompany = new Map<string, number>();
    const picked: RankedLead[] = [];
    for (const item of ranked) {
        const role = `${item.lead.company}|${item.lead.title}`.toLowerCase();
        if (seenRole.has(role)) continue;
        // Many applications to one employer at once read as spam and lower
        // the odds for each; two per company per run.
        const company = item.lead.company.toLowerCase();
        if ((perCompany.get(company) ?? 0) >= MAX_PER_COMPANY) continue;
        perCompany.set(company, (perCompany.get(company) ?? 0) + 1);
        seenRole.add(role);
        picked.push({lead: item.lead, score: item.score});
        if (picked.length >= limit) break;
    }
    return picked;
};

const clean = (values: unknown, max: number): string[] =>
    Array.isArray(values)
        ? [
              ...new Set(
                  values
                      .filter(
                          (value): value is string => typeof value === "string"
                      )
                      .map((value) => value.trim())
                      .filter((value) => value.length > 1 && value.length < 60)
              ),
          ].slice(0, max)
        : [];

/** Maps a model's answer into a plan, keeping only usable values. */
export const toSearchPlan = (value: unknown): SearchPlan => {
    const raw = (value ?? {}) as Record<string, unknown>;
    return {
        roles: clean(raw.roles, 6),
        skills: clean(raw.skills, 12),
        locations: clean(raw.locations, 4),
        remoteOk: raw.remoteOk !== false,
    };
};
