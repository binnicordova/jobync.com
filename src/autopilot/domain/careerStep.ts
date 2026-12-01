import {type Level, levelOf} from "./learning";
import type {SearchPlan} from "./searchPlan";

/**
 * Aiming one level up. The plan's roles carry no seniority on purpose (the
 * same work is posted at every level), so on its own the search never
 * reaches for the next step. The person's current title says where they
 * are; each run keeps a bounded share of its picks (NEXT_LEVEL_SHARE in
 * searchPlan.ts) for postings one level above it, and the current level
 * fills the rest.
 */
export type CareerStep = {
    /** The level the person's current title names. */
    readonly from: Level;
    /** One step up the ladder. */
    readonly to: readonly Level[];
    /** Next-level titles for discovery, e.g. "Staff Mobile Engineer". */
    readonly roles: readonly string[];
};

/** One step up the ladder levelOf knows. The top rungs have none. */
export const NEXT_LEVELS: Readonly<Record<Level, readonly Level[]>> = {
    intern: ["junior"],
    junior: ["mid"],
    mid: ["senior"],
    senior: ["staff", "lead"],
    lead: ["manager"],
    staff: [],
    manager: [],
};

/** Next-level titles added to discovery, so the search names the step. */
const MAX_STEP_ROLES = 3;

/**
 * How a level is written at the front of a title. "mid" is a title with no
 * level word, and managers are titled by what they manage, so neither adds
 * a title of its own; their postings are still recognised by levelOf.
 */
const TITLE_WORD: Partial<Record<Level, string>> = {
    junior: "Junior",
    senior: "Senior",
    staff: "Staff",
    lead: "Lead",
};

const LEVEL_PREFIX =
    /^(senior|sr\.?|junior|jr\.?|lead|staff|principal|mid(-level)?)\s+/i;

/**
 * The plan with the person's next step on it, read from their current title.
 * Without a title, or at the top of the ladder, the plan is unchanged.
 */
export const aimUp = (plan: SearchPlan, currentTitle?: string): SearchPlan => {
    const title = currentTitle?.trim();
    if (!title) return plan;
    const from = levelOf(title);
    const to = NEXT_LEVELS[from];
    if (to.length === 0) return plan;
    const roles = to
        .flatMap((level) => {
            const word = TITLE_WORD[level];
            return word
                ? plan.roles
                      .slice(0, 2)
                      .map(
                          (role) => `${word} ${role.replace(LEVEL_PREFIX, "")}`
                      )
                : [];
        })
        .slice(0, MAX_STEP_ROLES);
    return {...plan, step: {from, to, roles}};
};

/** Whether a posting's title is one level above the person's current one. */
export const isOneLevelUp = (plan: SearchPlan, title: string): boolean =>
    plan.step?.to.includes(levelOf(title)) ?? false;
