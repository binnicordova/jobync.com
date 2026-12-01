/**
 * Pay, as postings publish it and as the person asks for it. One reading of a
 * posting's range serves both the salary answer on a form
 * (salaryFromPosting) and the pay floor that ranks postings (payNudge).
 */

export type Currency = "USD" | "EUR" | "GBP" | "CAD" | "MXN" | "BRL" | "PEN";

/** A yearly range a posting states. Currency null when the line names none. */
export type PayRange = {
    readonly low: number;
    readonly high: number;
    readonly currency: Currency | null;
};

/** The least the person asks for, per year, from their salary answer. */
export type PayFloor = {readonly amount: number; readonly currency: Currency};

/** How much a published range moves a posting in the ranking, either way. */
export const PAY_NUDGE = 0.05;

const AMOUNT =
    /([$€£]|usd|eur|gbp|cad|mxn|brl|pen)?\s?(\d{2,3}(?:[,.]\d{3})+|\d{2,3}\s?k)\b/gi;

/** The person types amounts freely: "120000", "120 000", "$120k". */
const ASKED_AMOUNT = /(\d{1,3}(?:[,.\s]\d{3})+|\d{4,7}|\d{2,3}\s?k)\b/gi;

const PAY_LINE =
    /salary|compensation|pay|range|base|\$|€|£|usd|eur|gbp|cad|mxn|brl/i;

/** Hourly, weekly and monthly figures would read as a far lower yearly range. */
const NOT_YEARLY =
    /\b(hourly|weekly|monthly|mensual(es)?)\b|\b(per|a|an)\s+(hour|week|month)\b|\/\s?(h|hr|hour|wk|week|mo|month)\b|\b(al mes|por hora)\b/i;

// Specific dollars before the plain "$", which most postings mean as USD.
const CURRENCIES: ReadonlyArray<[Currency, RegExp]> = [
    ["CAD", /\bcad\b|\bca?\$/i],
    ["MXN", /\bmxn\b|\bmx\$/i],
    ["BRL", /\bbrl\b|\br\$/i],
    ["PEN", /\bpen\b|\bs\/\s?\d/i],
    ["EUR", /€|\beur\b/i],
    ["GBP", /£|\bgbp\b/i],
    ["USD", /\$|\busd\b/i],
];

const currencyIn = (text: string): Currency | null =>
    CURRENCIES.find(([, pattern]) => pattern.test(text))?.[0] ?? null;

const toNumber = (raw: string) => {
    const value = raw.toLowerCase().replace(/\s/g, "");
    if (value.endsWith("k")) return Number(value.slice(0, -1)) * 1000;
    return Number(value.replace(/[,.]/g, ""));
};

const plausible = (value: number) => value >= 10_000 && value <= 2_000_000;

/**
 * The yearly range a posting states ("$150,000 - $190,000", "USD
 * 120k–160k"), or null when it states none.
 */
export const payRangeOf = (posting: string): PayRange | null => {
    for (const line of posting.split(/\n/)) {
        if (!PAY_LINE.test(line) || NOT_YEARLY.test(line)) continue;
        const amounts = [...line.matchAll(AMOUNT)]
            .map((match) => toNumber(match[2]))
            .filter(plausible);
        if (amounts.length < 2) continue;
        const [low, high] = [amounts[0], amounts[1]].sort((a, b) => a - b);
        return {low, high, currency: currencyIn(line)};
    }
    return null;
};

/**
 * The person's salary answer as a floor: the lowest yearly amount it names,
 * in the currency it names. Null when it names no amount or no currency,
 * since a bare number can't be compared with a posting's range.
 */
export const payFloorOf = (answer: string): PayFloor | null => {
    if (!answer.trim() || NOT_YEARLY.test(answer)) return null;
    const currency = currencyIn(answer);
    if (!currency) return null;
    const amounts = [...answer.matchAll(ASKED_AMOUNT)]
        .map((match) => toNumber(match[1]))
        .filter(plausible);
    return amounts.length ? {amount: Math.min(...amounts), currency} : null;
};

/**
 * A posting whose published range sits above the asked pay (its midpoint at
 * or over it) ranks a little higher; one whose whole range is under it, a
 * little lower. No range, no asked pay or another currency: no change, so a
 * posting is never dropped for not stating its pay.
 */
export const payNudge = (
    floor: PayFloor | null,
    postingText: string
): number => {
    if (!floor) return 0;
    const range = payRangeOf(postingText);
    if (!range || range.currency !== floor.currency) return 0;
    if ((range.low + range.high) / 2 >= floor.amount) return PAY_NUDGE;
    if (range.high < floor.amount) return -PAY_NUDGE;
    return 0;
};
