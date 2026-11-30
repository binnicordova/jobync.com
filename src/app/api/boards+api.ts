/**
 * GET /api/boards?url=… — the web build's way to the job boards' public APIs,
 * which don't allow calls from other sites' pages. Only these three hosts are
 * ever fetched, so this can't be used to reach anything else.
 */
const ALLOWED_HOSTS = new Set([
    "boards-api.greenhouse.io",
    "api.lever.co",
    "api.ashbyhq.com",
]);

const MAX_BYTES = 12 * 1024 * 1024;

export async function GET(request: Request): Promise<Response> {
    const target = new URL(request.url).searchParams.get("url") ?? "";
    let url: URL;
    try {
        url = new URL(target);
    } catch {
        return Response.json({error: "Missing or invalid url"}, {status: 400});
    }
    if (url.protocol !== "https:" || !ALLOWED_HOSTS.has(url.host)) {
        return Response.json(
            {error: "Only job-board APIs are allowed"},
            {status: 400}
        );
    }
    try {
        const upstream = await fetch(url, {
            headers: {Accept: "application/json"},
            redirect: "error",
            signal: AbortSignal.timeout(15_000),
        });
        const body = await upstream.text();
        if (body.length > MAX_BYTES) {
            return Response.json({error: "Board too large"}, {status: 502});
        }
        return new Response(body, {
            status: upstream.status,
            headers: {
                "Content-Type": "application/json",
                "Cache-Control": "private, max-age=300",
            },
        });
    } catch {
        return Response.json(
            {error: "The job board didn't answer"},
            {status: 502}
        );
    }
}
