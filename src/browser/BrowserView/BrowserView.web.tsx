import {
    useCallback,
    useEffect,
    useImperativeHandle,
    useRef,
    useState,
} from "react";
import {View} from "react-native";
import {unwrapRedirectLink} from "../jobPage";
import type {BrowserViewProps} from "./types";

type LoadedPage = {url: string; title: string; html: string};
type History = {entries: string[]; index: number};

const PAGE_ENDPOINT = "/api/page?url=";

const escapeHtml = (value: string) =>
    value.replace(
        /[&<>"']/g,
        (char) =>
            ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;",
            })[char] ?? char
    );

const errorPage = (url: string, reason: string): LoadedPage => ({
    url,
    title: "Page not available",
    html: `<!doctype html><html><body style="font-family:-apple-system,system-ui,sans-serif;padding:32px;color:#334155">
<h2 style="margin:0 0 8px">This page couldn't be opened here</h2>
<p style="margin:0 0 16px">${escapeHtml(reason)}</p>
<p style="margin:0;font-size:13px;color:#64748b;word-break:break-all">${escapeHtml(url)}</p>
</body></html>`,
});

const fetchPage = async (url: string): Promise<LoadedPage> => {
    try {
        const response = await fetch(PAGE_ENDPOINT + encodeURIComponent(url));
        const body = (await response.json()) as Partial<LoadedPage> & {
            error?: string;
        };
        if (!response.ok || !body.html) {
            return errorPage(url, body.error ?? "The site didn't answer.");
        }
        return {url: body.url ?? url, title: body.title ?? "", html: body.html};
    } catch {
        return errorPage(url, "Check your connection and try again.");
    }
};

/**
 * Web: a browser can't show or read another site's page from inside this
 * app, so the server fetches it (/api/page) and the page renders in a
 * sandboxed frame with scripts disabled. Links, history and injected scripts
 * behave like the native WebView, so the screen is the same everywhere.
 */
export const BrowserView = ({
    url,
    onNavigationChange,
    onLoadStart,
    onLoadEnd,
    onMessage,
    style,
    ref,
}: BrowserViewProps) => {
    const frameRef = useRef<HTMLIFrameElement>(null);
    // Latest callbacks without making navigation depend on them; the screen
    // passes inline functions, and the frame must only reload when `url` does.
    const callbacks = useRef({
        onNavigationChange,
        onLoadStart,
        onLoadEnd,
        onMessage,
    });
    callbacks.current = {onNavigationChange, onLoadStart, onLoadEnd, onMessage};
    const [page, setPage] = useState<LoadedPage | null>(null);
    const historyRef = useRef<History>({entries: [], index: -1});
    const requestRef = useRef(0);

    const show = useCallback(async (target: string) => {
        const request = ++requestRef.current;
        callbacks.current.onLoadStart();
        const loaded = await fetchPage(target);
        if (request !== requestRef.current) return;
        const history = historyRef.current;
        // Redirects land on a different URL; keep the one the page reports.
        history.entries[history.index] = loaded.url;
        setPage(loaded);
        callbacks.current.onNavigationChange({
            url: loaded.url,
            title: loaded.title,
            canGoBack: history.index > 0,
            canGoForward: history.index < history.entries.length - 1,
        });
    }, []);

    const navigate = useCallback(
        (target: string) => {
            const history = historyRef.current;
            history.entries = [
                ...history.entries.slice(0, history.index + 1),
                target,
            ];
            history.index = history.entries.length - 1;
            void show(target);
        },
        [show]
    );

    const step = useCallback(
        (delta: number) => {
            const history = historyRef.current;
            const next = history.index + delta;
            if (next < 0 || next >= history.entries.length) return;
            history.index = next;
            void show(history.entries[next]);
        },
        [show]
    );

    // The screen navigates by changing `url`, as with the native WebView.
    useEffect(() => {
        navigate(url);
    }, [url, navigate]);

    useImperativeHandle(
        ref,
        () => ({
            injectJavaScript: (script: string) => {
                const document = frameRef.current?.contentDocument;
                if (!document || !page) return;
                // Same contract as the WebView bridge, run against the frame.
                const bridge = {
                    ReactNativeWebView: {
                        postMessage: (data: string) =>
                            callbacks.current.onMessage(data),
                    },
                    location: {href: page.url},
                };
                try {
                    new Function("document", "window", script)(
                        document,
                        bridge
                    );
                } catch (error) {
                    console.warn("[Browser] injected script failed", error);
                }
            },
            goBack: () => step(-1),
            goForward: () => step(1),
            reload: () => {
                const history = historyRef.current;
                if (history.index >= 0)
                    void show(history.entries[history.index]);
            },
        }),
        [page, show, step]
    );

    /** Keep navigation inside the app: every link goes back through the proxy. */
    const handleFrameLoad = () => {
        const document = frameRef.current?.contentDocument;
        if (document && page) {
            document.addEventListener(
                "click",
                (event) => {
                    const anchor = (event.target as Element | null)?.closest?.(
                        "a[href]"
                    ) as HTMLAnchorElement | null;
                    if (!anchor) return;
                    const raw = anchor.getAttribute("href") ?? "";
                    if (raw.startsWith("#")) return;
                    event.preventDefault();
                    const target = unwrapRedirectLink(
                        new URL(raw, page.url).toString()
                    );
                    if (/^https?:\/\//i.test(target)) navigate(target);
                },
                true
            );
            // Search boxes inside the page go through the proxy as GET
            // requests (DuckDuckGo's home form is POST but accepts GET).
            // Login forms are never sent, so credentials can't end up in a URL.
            document.addEventListener(
                "submit",
                (event) => {
                    event.preventDefault();
                    const form = event.target as HTMLFormElement;
                    if (form.querySelector('input[type="password"]')) return;
                    const action = new URL(
                        form.getAttribute("action") || page.url,
                        page.url
                    );
                    const fields = new FormData(form);
                    for (const [key, value] of fields) {
                        if (typeof value === "string") {
                            action.searchParams.set(key, value);
                        }
                    }
                    navigate(action.toString());
                },
                true
            );
        }
        callbacks.current.onLoadEnd();
    };

    return (
        <View style={style}>
            {page ? (
                <iframe
                    ref={frameRef}
                    key={page.url}
                    title={page.title || "Job page"}
                    srcDoc={page.html}
                    // No allow-scripts: the page's own code never runs. Same
                    // origin lets the app read the page, like a WebView;
                    // forms are allowed only so the app can intercept them.
                    sandbox="allow-same-origin allow-forms"
                    referrerPolicy="no-referrer"
                    onLoad={handleFrameLoad}
                    style={{border: 0, width: "100%", height: "100%"}}
                />
            ) : null}
        </View>
    );
};
