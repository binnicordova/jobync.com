/**
 * When Jobync may check a posting without being asked.
 *
 * On-device inference is free and the posting never leaves the phone, so the
 * app can afford to triage every job page the user opens. Cloud calls cost
 * money and send data out, so they only ever happen on a tap.
 */

/** Below this, the page is a list or a stub, not a posting worth triaging. */
export const AUTO_TRIAGE_MIN_POSTING_CHARS = 400;

export type AutoTriageContext = {
    readonly onDeviceModelReady: boolean;
    readonly hasProfile: boolean;
    readonly postingChars: number;
    readonly alreadyTriaged: boolean;
};

export const canAutoTriage = (context: AutoTriageContext): boolean =>
    context.onDeviceModelReady &&
    context.hasProfile &&
    !context.alreadyTriaged &&
    context.postingChars >= AUTO_TRIAGE_MIN_POSTING_CHARS;

/** Same posting, same verdict: ignore tracking parameters and fragments. */
export const postingKey = (url: string): string => {
    if (!/^https?:\/\//i.test(url)) return url.trim();
    try {
        const parsed = new URL(url);
        return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, "");
    } catch {
        return url.trim();
    }
};
