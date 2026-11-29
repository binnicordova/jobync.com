/**
 * Web: Google refuses server-side fetches, so the browser proxy can't open it.
 * DuckDuckGo's HTML results page is plain, server-rendered and proxy-friendly.
 */
export const SEARCH_ENGINE = {
    home: "https://html.duckduckgo.com/html/",
    query: "https://html.duckduckgo.com/html/?q=",
} as const;
