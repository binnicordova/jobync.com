import {lookup} from "node:dns/promises";
import {
    fetchPublicPage,
    PageFetchError,
} from "@/browser/server/fetchPublicPage";
import {UnsafeUrlError} from "@/browser/server/publicUrl";

const resolve = async (hostname: string) =>
    (await lookup(hostname, {all: true})).map((entry) => entry.address);

/**
 * GET /api/page?url=… — the engine behind the web version of the in-app
 * browser. A web page can't read another site's content, so the server
 * fetches it, removes scripts, and the app shows it in a sandboxed frame.
 */
export async function GET(request: Request): Promise<Response> {
    const target = new URL(request.url).searchParams.get("url");
    if (!target) {
        return Response.json({error: "Missing url"}, {status: 400});
    }
    try {
        const page = await fetchPublicPage(target, {fetch, resolve});
        return Response.json(page, {
            headers: {"Cache-Control": "private, max-age=60"},
        });
    } catch (error) {
        if (error instanceof UnsafeUrlError) {
            return Response.json({error: error.message}, {status: 400});
        }
        if (error instanceof PageFetchError) {
            return Response.json(
                {error: error.message},
                {status: error.status}
            );
        }
        const message =
            error instanceof Error && error.name === "TimeoutError"
                ? "The site took too long to answer"
                : "The page couldn't be opened";
        return Response.json({error: message}, {status: 502});
    }
}
