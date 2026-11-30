import type {BoardRef} from "../domain/lead";

/**
 * The only hosts the autopilot calls for jobs: the three boards' public,
 * documented posting APIs. No scraping, no sign-in, nothing a job board's
 * terms forbid. Shared by the native client and the web's server route.
 */
const TOKEN = /^[a-z0-9_.-]{1,80}$/i;
const JOB_ID = /^\d{1,20}$/;

export const boardListUrl = (ref: BoardRef): string | null => {
    if (!TOKEN.test(ref.token)) return null;
    const token = encodeURIComponent(ref.token);
    switch (ref.board) {
        case "greenhouse":
            return `https://boards-api.greenhouse.io/v1/boards/${token}/jobs`;
        case "lever":
            return `https://api.lever.co/v0/postings/${token}?mode=json`;
        case "ashby":
            return `https://api.ashbyhq.com/posting-api/job-board/${token}`;
    }
};

export const greenhouseJobUrl = (
    token: string,
    jobId: string
): string | null =>
    TOKEN.test(token) && JOB_ID.test(jobId)
        ? `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs/${jobId}`
        : null;

export const isBoard = (value: unknown): value is BoardRef["board"] =>
    value === "greenhouse" || value === "lever" || value === "ashby";
