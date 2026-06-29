import {type FetchRequestInit, fetch} from "expo/fetch";
import {cacheKey, getCache, setCache} from "@/utils/cache";

const baseHeaders = {
    Acept: "application/json",
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "public, max-age=86400, must-revalidate",
};

const METHOD = {
    GET: "GET",
};

const getResponseSnippet = async (res: Response) => {
    try {
        const text = await res.text();
        return text.replace(/\s+/g, " ").trim().slice(0, 240);
    } catch {
        return "";
    }
};

const parseJsonResponse = <T>(raw: string, context: string): T => {
    if (!raw.trim()) {
        throw new Error(`${context} returned an empty response body`);
    }

    try {
        return JSON.parse(raw) as T;
    } catch {
        throw new Error(`${context} returned a non-JSON response body`);
    }
};

type Http = {
    get: <T>(url: string, headers?: Record<string, string>) => Promise<T>;
    post: <T>(
        url: string,
        body: Record<string, unknown> | Record<string, unknown>[],
        headers?: Record<string, string>
    ) => Promise<T>;
};

export const http: Http = {
    get: async <T>(url: string, headers = {}): Promise<T> => {
        const key = cacheKey(url, METHOD.GET);

        const options: FetchRequestInit = {
            method: METHOD.GET,
            headers: {
                ...baseHeaders,
                ...headers,
            } as HeadersInit,
        };
        const res = await fetch(url, options);
        if (res.status < 200 || res.status >= 300) {
            const cachedData = await getCache<T>(key);
            if (cachedData) return cachedData;
            const snippet = await getResponseSnippet(res);
            throw new Error(
                `[HTTP GET] ${url} failed with ${res.status} ${res.statusText}${snippet ? `: ${snippet}` : ""}`
            );
        }

        const raw = await res.text();
        const data = parseJsonResponse<T>(raw, `[HTTP GET] ${url}`);
        setCache<T>(key, data);
        return data as T;
    },
    post: async <T>(
        url: string,
        body: Record<string, unknown> | Record<string, unknown>[],
        headers = {}
    ): Promise<T> => {
        const options: FetchRequestInit = {
            method: "POST",
            headers: {
                ...baseHeaders,
                ...headers,
            } as HeadersInit,
            body: JSON.stringify(body),
        };
        const res = await fetch(url, options);
        if (res.status < 200 || res.status >= 300) {
            const snippet = await getResponseSnippet(res);
            throw new Error(
                `[HTTP POST] ${url} failed with ${res.status} ${res.statusText}${snippet ? `: ${snippet}` : ""}`
            );
        }

        const raw = await res.text();
        return parseJsonResponse<T>(raw, `[HTTP POST] ${url}`);
    },
};
