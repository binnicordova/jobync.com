import {
    type BoardRef,
    greenhouseJobId,
    type Lead,
    parseBoard,
    parseGreenhouseJobText,
} from "../domain/lead";
import {boardListUrl, greenhouseJobUrl} from "./boardEndpoints";

/** Port: where the autopilot gets postings. */
export type JobBoardsPort = {
    list(ref: BoardRef, signal?: AbortSignal): Promise<Lead[]>;
    /** Fills in a lead's text when the listing came without it. */
    withText(lead: Lead, signal?: AbortSignal): Promise<Lead>;
};

const TIMEOUT_MS = 15_000;

/**
 * A request that gives up after a timeout or when the run stops. Built by
 * hand: React Native has no AbortSignal.timeout or AbortSignal.any.
 */
export const fetchWithTimeout = async (
    url: string,
    init: RequestInit,
    signal?: AbortSignal,
    timeoutMs = TIMEOUT_MS
): Promise<Response> => {
    const controller = new AbortController();
    const stop = () => controller.abort();
    const timer = setTimeout(stop, timeoutMs);
    signal?.addEventListener("abort", stop);
    try {
        return await fetch(url, {...init, signal: controller.signal});
    } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", stop);
    }
};

const getJson = async (url: string, signal?: AbortSignal): Promise<unknown> => {
    const response = await fetchWithTimeout(
        url,
        {headers: {Accept: "application/json"}},
        signal
    );
    if (!response.ok)
        throw new Error(`${response.status} from ${url.split("/")[2]}`);
    return response.json();
};

/** Token from a Greenhouse hosted posting URL. */
const greenhouseToken = (postingUrl: string) =>
    postingUrl.match(/greenhouse\.io\/([^/]+)\/jobs\//)?.[1] ?? "";

/**
 * A board client over any JSON fetcher. iOS and Android call the boards
 * directly (jobBoards.ts); the web goes through the app's server
 * (jobBoards.web.ts), because Greenhouse and Lever send no CORS headers.
 */
export const createJobBoards = (fetchJson = getJson): JobBoardsPort => ({
    async list(ref, signal) {
        const url = boardListUrl(ref);
        if (!url) return [];
        return parseBoard(ref, await fetchJson(url, signal));
    },
    async withText(lead, signal) {
        if (lead.text || lead.board !== "greenhouse") return lead;
        const id = greenhouseJobId(lead.postingUrl);
        const url =
            id && greenhouseJobUrl(greenhouseToken(lead.postingUrl), id);
        if (!url) return lead;
        return {
            ...lead,
            text: parseGreenhouseJobText(await fetchJson(url, signal)),
        };
    },
});
