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
    let safe = stripDangerousAttributes(stripElements(html));
    safe = /<head[^>]*>/i.test(safe)
        ? safe.replace(/<head([^>]*)>/i, `<head$1>${base}`)
        : `${base}${safe}`;
    return {url: finalUrl, title: titleOf(html), html: safe};
};
