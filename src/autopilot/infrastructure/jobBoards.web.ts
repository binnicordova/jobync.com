import {
    createJobBoards,
    fetchWithTimeout,
    type JobBoardsPort,
} from "./jobBoardsClient";

export type {JobBoardsPort} from "./jobBoardsClient";

/**
 * Web: Greenhouse and Lever don't send CORS headers, so the browser asks the
 * app's own server (/api/boards), which only ever calls the three boards'
 * public APIs.
 */
const viaServer = async (
    url: string,
    signal?: AbortSignal
): Promise<unknown> => {
    const response = await fetchWithTimeout(
        `/api/boards?url=${encodeURIComponent(url)}`,
        {},
        signal,
        20_000
    );
    if (!response.ok)
        throw new Error(`Board request failed (${response.status})`);
    return response.json();
};

export const jobBoards: JobBoardsPort = createJobBoards(viaServer);
