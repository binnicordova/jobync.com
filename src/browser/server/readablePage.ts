/**
 * Turns a fetched page into something safe to show in the web browser's
 * sandboxed frame. The frame already runs without scripts; stripping them
 * here as well is defense in depth and keeps the payload small.
 */

const REMOVED_ELEMENTS = [
    "script",
    "iframe",
    "object",
    "embed",
    "frame",
    "frameset",
    "applet",
    "template",
];

const stripElements = (html: string) =>
    REMOVED_ELEMENTS.reduce(
        (result, tag) =>
            result
                .replace(
                    new RegExp(`<${tag}\\b[\\s\\S]*?<\\/${tag}\\s*>`, "gi"),
                    ""
                )
                .replace(new RegExp(`<${tag}\\b[^>]*\\/?>`, "gi"), ""),
        html
    );

const stripDangerousAttributes = (html: string) =>
    html
        // Inline event handlers: onclick="…", onload='…', onerror=…
        .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
        // javascript: and data:text/html URLs in links and sources
        .replace(
            /\s+(href|src|action|formaction)\s*=\s*("\s*(javascript|data:text\/html)[^"]*"|'\s*(javascript|data:text\/html)[^']*')/gi,
            ""
        )
        // Meta refresh would navigate the frame away from the proxy.
        .replace(/<meta[^>]+http-equiv\s*=\s*["']?refresh[^>]*>/gi, "")
        // Our own <base> decides how relative links resolve.
        .replace(/<base\b[^>]*>/gi, "")
        // Script preloads would only fetch code the frame can't run.
        .replace(/<link\b[^>]*\brel\s*=\s*["']?modulepreload[^>]*>/gi, "")
        .replace(/<link\b[^>]*\bas\s*=\s*["']?script[^>]*>/gi, "");

const titleOf = (html: string) =>
    (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "")
        .replace(/\s+/g, " ")
        .trim();

const decodeJsonHtml = (value: string) =>
    value
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, "&");

const escapeText = (value: string) =>
    value.replace(/[&<>"]/g, (char) =>
        char === "&"
            ? "&amp;"
            : char === "<"
              ? "&lt;"
              : char === ">"
                ? "&gt;"
                : "&quot;"
    );

/** Text a reader would see once scripts and markup are gone. */
const visibleTextLength = (html: string) =>
    (html.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html)
        .replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim().length;

type JobPostingData = {title: string; company: string; description: string};

/** schema.org JobPosting from the page's JSON-LD, which job boards add for search engines. */
export const jobPostingData = (html: string): JobPostingData | null => {
    const blocks = html.matchAll(
        /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
    );
    for (const block of blocks) {
        try {
            const parsed = JSON.parse(block[1]);
            const items = Array.isArray(parsed) ? parsed : [parsed];
            const posting = items.find(
                (item) => item && item["@type"] === "JobPosting"
            );
            if (posting?.title && posting.description) {
                return {
                    title: String(posting.title),
                    company: String(posting.hiringOrganization?.name ?? ""),
                    description: decodeJsonHtml(String(posting.description)),
                };
            }
        } catch {
            // Not JSON, or not a posting: keep looking.
        }
    }
    return null;
};

/**
 * Pages built entirely by scripts (Ashby, many careers sites) are blank in a
 * frame that can't run them. When such a page carries a JobPosting, show the
 * posting itself instead of an empty shell.
 */
const withPostingFallback = (html: string): string => {
    if (visibleTextLength(html) >= 400) return html;
    const posting = jobPostingData(html);
    if (!posting) return html;
    const article = `<article style="font-family:-apple-system,system-ui,sans-serif;max-width:760px;margin:0 auto;padding:24px;line-height:1.55;color:#1e293b"><h1 style="margin:0 0 4px">${escapeText(posting.title)}</h1><p style="margin:0 0 20px;color:#64748b">${escapeText(posting.company)}</p>${posting.description}</article>`;
    return /<body[^>]*>/i.test(html)
        ? html.replace(/<body([^>]*)>/i, `<body$1>${article}`)
        : `${html}${article}`;
};

export type ReadablePage = {
    readonly url: string;
    readonly title: string;
    readonly html: string;
};

/** Sanitizes the page and points relative links at the original site. */
export const toReadablePage = (
    html: string,
    finalUrl: string
): ReadablePage => {
    const base = `<base href="${finalUrl.replace(/"/g, "&quot;")}">`;
    let safe = stripDangerousAttributes(
        stripElements(withPostingFallback(html))
    );
    safe = /<head[^>]*>/i.test(safe)
        ? safe.replace(/<head([^>]*)>/i, `<head$1>${base}`)
        : `${base}${safe}`;
    return {url: finalUrl, title: titleOf(html), html: safe};
};
