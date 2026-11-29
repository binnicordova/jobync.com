import {type AddressResolver, assertPublicUrl} from "./publicUrl";
import {type ReadablePage, toReadablePage} from "./readablePage";

const MAX_REDIRECTS = 5;
const MAX_BYTES = 3 * 1024 * 1024;
const TIMEOUT_MS = 12_000;
/** A normal desktop browser identity, so job boards serve their regular page. */
const USER_AGENT =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0 Safari/537.36";

/**
 * Search engines answer server-side fetches with a bot check after a while.
 * Showing that puzzle in the app helps nobody, so it becomes a clear error.
 */
const BOT_CHALLENGE_MARKERS = [
    "bots use DuckDuckGo too",
    "anomaly-modal",
    "unusual traffic from your computer network",
];

export const isBotChallenge = (html: string): boolean =>
    BOT_CHALLENGE_MARKERS.some((marker) => html.includes(marker));

export class PageFetchError extends Error {
    readonly status: number;
    constructor(message: string, status = 502) {
        super(message);
        this.name = "PageFetchError";
        this.status = status;
    }
}

const readCapped = async (response: Response): Promise<string> => {
    const reader = response.body?.getReader();
    if (!reader) return response.text();
    const chunks: Uint8Array[] = [];
    let received = 0;
    for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        received += value.byteLength;
        if (received > MAX_BYTES) {
            await reader.cancel();
            throw new PageFetchError("Page is too large to open", 413);
        }
        chunks.push(value);
    }
    return new TextDecoder().decode(Buffer.concat(chunks));
};

/**
 * Fetches a public web page for the web version of the in-app browser.
 * Redirects are followed by hand so every hop passes the public-URL check.
 */
export const fetchPublicPage = async (
    rawUrl: string,
    deps: {fetch: typeof fetch; resolve: AddressResolver}
): Promise<ReadablePage> => {
    let current = rawUrl;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
        const url = await assertPublicUrl(current, deps.resolve);
        const response = await deps.fetch(url, {
            redirect: "manual",
            signal: AbortSignal.timeout(TIMEOUT_MS),
            headers: {
                "User-Agent": USER_AGENT,
                Accept: "text/html,application/xhtml+xml",
                "Accept-Language": "en-US,en;q=0.9",
            },
        });

        const location = response.headers.get("location");
        if (response.status >= 300 && response.status < 400 && location) {
            current = new URL(location, url).toString();
            continue;
        }
        if (!response.ok) {
            throw new PageFetchError(
                `The site answered ${response.status}`,
                response.status === 404 ? 404 : 502
            );
        }
        const type = response.headers.get("content-type") ?? "";
        if (!/text\/html|application\/xhtml/i.test(type)) {
            throw new PageFetchError("That link isn't a web page", 415);
        }
        const html = await readCapped(response);
        if (isBotChallenge(html)) {
            throw new PageFetchError(
                "Search is busy right now. Open a job link directly, or try again in a few minutes.",
                429
            );
        }
        return toReadablePage(html, url.toString());
    }
    throw new PageFetchError("Too many redirects", 508);
};
