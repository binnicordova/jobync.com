/**
 * Port: drives the visible in-app browser. The autopilot opens pages and runs
 * page scripts through this, so the person sees every step it takes.
 */
export type PageDriver = {
    /** Navigates and resolves when the page has loaded (or after a timeout). */
    open(url: string, signal?: AbortSignal): Promise<void>;
    /** Runs a page script and resolves with its single reply. */
    run<T>(
        build: (requestId: number) => string,
        timeoutMs?: number
    ): Promise<T>;
};

type Pending = {
    resolve: (value: unknown) => void;
    reject: (error: Error) => void;
    timer: ReturnType<typeof setTimeout>;
};

const LOAD_TIMEOUT_MS = 20_000;
const SCRIPT_TIMEOUT_MS = 8_000;

/**
 * Adapter over BrowserView: the screen forwards onLoadEnd and onMessage here,
 * and gives it a way to navigate and inject. Replies are matched to requests
 * by id, so the page's own messages and other readers never get mixed in.
 */
export class BrowserPageDriver implements PageDriver {
    private nextId = 10_000;
    private readonly pending = new Map<number, Pending>();
    private loadWaiters: Array<() => void> = [];

    constructor(
        private readonly browser: {
            navigate: (url: string) => void;
            inject: (script: string) => void;
        }
    ) {}

    open(url: string, signal?: AbortSignal): Promise<void> {
        return new Promise((resolve, reject) => {
            if (signal?.aborted) {
                reject(new Error("stopped"));
                return;
            }
            let settled = false;
            const done = () => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                signal?.removeEventListener("abort", onAbort);
                resolve();
            };
            const onAbort = () => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                reject(new Error("stopped"));
            };
            const timer = setTimeout(done, LOAD_TIMEOUT_MS);
            signal?.addEventListener("abort", onAbort);
            this.loadWaiters.push(done);
            this.browser.navigate(url);
        });
    }

    run<T>(
        build: (requestId: number) => string,
        timeoutMs = SCRIPT_TIMEOUT_MS
    ): Promise<T> {
        const requestId = this.nextId++;
        return new Promise<T>((resolve, reject) => {
            const timer = setTimeout(() => {
                this.pending.delete(requestId);
                reject(new Error("The page didn't answer"));
            }, timeoutMs);
            this.pending.set(requestId, {
                resolve: resolve as (value: unknown) => void,
                reject,
                timer,
            });
            this.browser.inject(build(requestId));
        });
    }

    /** Call from BrowserView's onLoadEnd. */
    notifyLoadEnd(): void {
        const waiters = this.loadWaiters;
        this.loadWaiters = [];
        for (const done of waiters) done();
    }

    /** Call from BrowserView's onMessage; true when the message was the autopilot's. */
    handleMessage(data: string): boolean {
        let message: {type?: unknown; requestId?: unknown; message?: unknown};
        try {
            message = JSON.parse(data);
        } catch {
            return false;
        }
        if (
            typeof message.type !== "string" ||
            !message.type.startsWith("AP_")
        ) {
            return false;
        }
        const pending =
            typeof message.requestId === "number"
                ? this.pending.get(message.requestId)
                : undefined;
        if (!pending) return true;
        this.pending.delete(message.requestId as number);
        clearTimeout(pending.timer);
        if (message.type === "AP_ERROR") {
            pending.reject(
                new Error(String(message.message ?? "Page script failed"))
            );
        } else {
            pending.resolve(message);
        }
        return true;
    }
}
