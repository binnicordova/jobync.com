/**
 * Rules for the in-app browser: which pages are job postings, and how the
 * address bar turns what the user typed into a URL.
 */

const JOB_POSTING_PATTERNS: readonly RegExp[] = [
    /linkedin\.com\/jobs\/(view|collections|search)/,
    /indeed\.[a-z.]+\/(viewjob|job|rc\/clk|pagead)/,
    /greenhouse\.io\/.+\/jobs\/\d+/,
    /jobs\.lever\.co\/[^/]+\/[\w-]+/,
    /myworkdayjobs\.com\/.+\/job\//,
    /jobs\.ashbyhq\.com\/[^/]+\/[\w-]+/,
    /workable\.com\/.+\/j\//,
    /\/careers?\/.+/,
    /\/jobs?\/[^/?#]+/,
];

/** True for pages that look like a single job posting, not any page at all. */
export const isJobPostingUrl = (url: string): boolean => {
    if (!/^https?:\/\//i.test(url)) return false;
    return JOB_POSTING_PATTERNS.some((pattern) => pattern.test(url));
};

const DEFAULT_SEARCH_URL = "https://www.google.com/search?q=";

/**
 * Address-bar input to a URL. Anything with a space is a search, even when
 * it contains dots or starts with a scheme, so a half-cleared bar never turns
 * into a broken address.
 */
export const toNavigableUrl = (
    input: string,
    searchUrl: string = DEFAULT_SEARCH_URL
): string | null => {
    const value = input.trim();
    if (!value) return null;
    if (/\s/.test(value)) return searchUrl + encodeURIComponent(value);
    if (/^https?:\/\//i.test(value)) return value;
    if (/^[^\s/]+\.[a-z]{2,}(\/|$|\?|#|:)/i.test(value))
        return `https://${value}`;
    return searchUrl + encodeURIComponent(value);
};

/**
 * Search engines wrap result links in a redirect; open the real page instead
 * (DuckDuckGo's /l/?uddg=…, Google's /url?q=…).
 */
export const unwrapRedirectLink = (url: string): string => {
    try {
        const parsed = new URL(url);
        if (
            /(^|\.)duckduckgo\.com$/.test(parsed.hostname) &&
            parsed.pathname.startsWith("/l/")
        ) {
            return parsed.searchParams.get("uddg") ?? url;
        }
        if (
            /(^|\.)google\.[a-z.]+$/.test(parsed.hostname) &&
            parsed.pathname === "/url"
        ) {
            return (
                parsed.searchParams.get("q") ??
                parsed.searchParams.get("url") ??
                url
            );
        }
        return url;
    } catch {
        return url;
    }
};
