import {postingKey} from "@/career/domain/autoTriage";

/** The three applicant tracking systems with public, unauthenticated job APIs. */
export type Board = "greenhouse" | "lever" | "ashby";

/** One open posting found by discovery, before anyone has judged it. */
export type Lead = {
    /** Stable identity across runs (see postingKey). */
    readonly id: string;
    readonly board: Board;
    readonly company: string;
    readonly title: string;
    readonly location: string;
    /** The posting page the user would open. */
    readonly postingUrl: string;
    /** The page that holds the application form. */
    readonly applyUrl: string;
    /** Plain text of the posting, from the board's own API. */
    readonly text: string;
    /** Epoch ms; 0 when the board doesn't say. */
    readonly postedAt: number;
};

/** Where a company's board lives, e.g. {board: "lever", token: "spotify"}. */
export type BoardRef = {readonly board: Board; readonly token: string};

const ENTITIES: Record<string, string> = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " ",
    "#39": "'",
};

export const decodeEntities = (value: string): string =>
    value.replace(/&(#x?[0-9a-f]+|[a-z]+\d*);/gi, (match, code: string) => {
        const lower = code.toLowerCase();
        if (lower in ENTITIES) return ENTITIES[lower];
        if (lower.startsWith("#x")) {
            return String.fromCodePoint(Number.parseInt(lower.slice(2), 16));
        }
        if (lower.startsWith("#")) {
            return String.fromCodePoint(Number.parseInt(lower.slice(1), 10));
        }
        return match;
    });

/**
 * HTML to readable text. Elements hidden with inline styles are dropped:
 * text a reader can't see has no business reaching the model.
 */
export const htmlToText = (html: string): string =>
    decodeEntities(
        decodeEntities(html)
            .replace(
                /<([a-z0-9]+)[^>]*style="[^"]*(display:\s*none|visibility:\s*hidden|font-size:\s*0)[^"]*"[^>]*>[\s\S]*?<\/\1>/gi,
                " "
            )
            .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
            .replace(/<(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, "\n")
            .replace(/<li[^>]*>/gi, "- ")
            .replace(/<[^>]+>/g, " ")
    )
        .replace(/[ \t\f\v]+/g, " ")
        .replace(/\s*\n\s*/g, "\n")
        .trim();

const text = (value: unknown): string =>
    typeof value === "string" ? value.trim() : "";

const rows = (value: unknown): Array<Record<string, unknown>> =>
    Array.isArray(value)
        ? value.filter((row): row is Record<string, unknown> =>
              Boolean(row && typeof row === "object")
          )
        : [];

const time = (value: unknown): number => {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    const parsed = Date.parse(text(value));
    return Number.isFinite(parsed) ? parsed : 0;
};

const titleCase = (token: string) =>
    token
        .split(/[-_]/)
        .filter(Boolean)
        .map((part) => part[0].toUpperCase() + part.slice(1))
        .join(" ");

/** A lead needs a title and a page; the text may come later (see Greenhouse). */
const lead = (fields: Omit<Lead, "id">): Lead | null =>
    fields.title && fields.postingUrl
        ? {...fields, id: postingKey(fields.postingUrl)}
        : null;

/**
 * GET boards-api.greenhouse.io/v1/boards/{token}/jobs
 *
 * Listed without content (a large board is megabytes with it); the text of
 * the few leads worth judging comes from {@link parseGreenhouseJobText}.
 * `absolute_url` often points at the company's own careers page, which wraps
 * the form in a frame; Greenhouse's hosted board shows the form itself.
 */
export const parseGreenhouseJobs = (token: string, body: unknown): Lead[] =>
    rows((body as {jobs?: unknown})?.jobs)
        .map((job) => {
            const id = String(job.id ?? "");
            const hosted = `https://job-boards.greenhouse.io/${token}/jobs/${id}`;
            return lead({
                board: "greenhouse",
                company: text(job.company_name) || titleCase(token),
                title: text(job.title),
                location: text((job.location as {name?: unknown})?.name),
                postingUrl: hosted,
                // The embed form is the application itself, on Greenhouse's
                // own domain: it never redirects to a company careers site.
                applyUrl: `https://job-boards.greenhouse.io/embed/job_app?for=${token}&token=${id}`,
                text: htmlToText(text(job.content)),
                postedAt: time(job.first_published ?? job.updated_at),
            });
        })
        .filter((item): item is Lead => item !== null);

/** GET boards-api.greenhouse.io/v1/boards/{token}/jobs/{id} */
export const parseGreenhouseJobText = (body: unknown): string =>
    htmlToText(text((body as {content?: unknown})?.content));

/** Greenhouse job id from a hosted posting URL. */
export const greenhouseJobId = (postingUrl: string): string | null =>
    postingUrl.match(/greenhouse\.io\/[^/]+\/jobs\/(\d+)/)?.[1] ?? null;

/** GET api.lever.co/v0/postings/{token}?mode=json */
export const parseLeverPostings = (token: string, body: unknown): Lead[] =>
    rows(body)
        .map((posting) => {
            const lists = rows(posting.lists)
                .map(
                    (list) =>
                        `${text(list.text)}\n${htmlToText(text(list.content))}`
                )
                .join("\n");
            const hosted = text(posting.hostedUrl);
            return lead({
                board: "lever",
                company: titleCase(token),
                title: text(posting.text),
                location: text(
                    (posting.categories as {location?: unknown})?.location
                ),
                postingUrl: hosted,
                applyUrl: text(posting.applyUrl) || `${hosted}/apply`,
                text: [
                    text(posting.descriptionPlain),
                    lists,
                    text(posting.additionalPlain),
                ]
                    .filter(Boolean)
                    .join("\n"),
                postedAt: time(posting.createdAt),
            });
        })
        .filter((item): item is Lead => item !== null);

/** GET api.ashbyhq.com/posting-api/job-board/{token} */
export const parseAshbyJobs = (token: string, body: unknown): Lead[] =>
    rows((body as {jobs?: unknown})?.jobs)
        .filter((job) => job.isListed !== false)
        .map((job) => {
            const hosted = text(job.jobUrl);
            return lead({
                board: "ashby",
                company: titleCase(token),
                title: text(job.title),
                location: text(job.location),
                postingUrl: hosted,
                applyUrl: text(job.applyUrl) || `${hosted}/application`,
                text:
                    text(job.descriptionPlain) ||
                    htmlToText(text(job.descriptionHtml)),
                postedAt: time(job.publishedAt),
            });
        })
        .filter((item): item is Lead => item !== null);

export const parseBoard = (ref: BoardRef, body: unknown): Lead[] => {
    switch (ref.board) {
        case "greenhouse":
            return parseGreenhouseJobs(ref.token, body);
        case "lever":
            return parseLeverPostings(ref.token, body);
        case "ashby":
            return parseAshbyJobs(ref.token, body);
    }
};

const BOARD_URL_PATTERNS: ReadonlyArray<[Board, RegExp]> = [
    [
        "greenhouse",
        /(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io\/(?:embed\/job_board\?for=)?([a-z0-9_-]+)/gi,
    ],
    ["lever", /jobs\.(?:eu\.)?lever\.co\/([a-z0-9_.-]+)/gi],
    ["ashby", /jobs\.ashbyhq\.com\/([a-z0-9_.%-]+)/gi],
];

const NOT_A_TOKEN = new Set(["embed", "jobs", "api", "v1", "search"]);

/**
 * Finds job-board references in free text (a grounded search answer, a list
 * of links). Deterministic, so the model can't make up a board: a token that
 * doesn't exist simply returns no jobs.
 */
export const findBoardRefs = (value: string): BoardRef[] => {
    const seen = new Set<string>();
    const refs: BoardRef[] = [];
    for (const [board, pattern] of BOARD_URL_PATTERNS) {
        for (const match of value.matchAll(pattern)) {
            const token = decodeURIComponent(match[1]).toLowerCase();
            const key = `${board}:${token}`;
            if (NOT_A_TOKEN.has(token) || seen.has(key)) continue;
            seen.add(key);
            refs.push({board, token});
        }
    }
    return refs;
};

/** Same posting from two sources, or two runs: keep the first. */
export const dedupeLeads = (
    leads: readonly Lead[],
    alreadySeen: ReadonlySet<string> = new Set()
): Lead[] => {
    const seen = new Set(alreadySeen);
    const byCompanyTitle = new Set<string>();
    return leads.filter((item) => {
        const companyTitle = `${item.company}|${item.title}|${item.location}`
            .toLowerCase()
            .replace(/\s+/g, " ");
        if (seen.has(item.id) || byCompanyTitle.has(companyTitle)) return false;
        seen.add(item.id);
        byCompanyTitle.add(companyTitle);
        return true;
    });
};
