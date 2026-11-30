import type {Application} from "./application";

/**
 * A cap on applications per week. People who send 11-20 applications get
 * interviews at more than three times the rate of people who send 100+
 * (Huntr, Q1 2026, 139,927 applications), so the autopilot spends a small
 * budget on the best fits instead of sending everything it finds.
 */
export const DEFAULT_WEEKLY_BUDGET = 15;

/** Monday 00:00 local time of the week that contains `now`. */
export const weekStart = (now: number): number => {
    const date = new Date(now);
    const daysSinceMonday = (date.getDay() + 6) % 7;
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - daysSinceMonday);
    return date.getTime();
};

export const sentThisWeek = (
    applications: readonly Application[],
    now = Date.now()
): number => {
    const start = weekStart(now);
    return applications.filter(
        (application) =>
            application.status === "sent" && (application.sentAt ?? 0) >= start
    ).length;
};

export const remainingBudget = (
    applications: readonly Application[],
    weeklyBudget = DEFAULT_WEEKLY_BUDGET,
    now = Date.now()
): number => Math.max(0, weeklyBudget - sentThisWeek(applications, now));
