import {isBotChallenge} from "./fetchPublicPage";
import {toReadablePage} from "./readablePage";

const PAGE = `<!doctype html><html><head><title> Senior RN  Engineer </title>
<base href="https://evil.example/"><meta http-equiv="refresh" content="0;url=https://evil.example">
<script>alert(1)</script><link rel="modulepreload" href="/app.js"><link rel="preload" as="script" href="/x.js"></head>
<body onload="steal()"><h1>Senior RN Engineer</h1>
<a href="javascript:alert(1)">bad</a><a href="/apply">Apply</a>
<iframe src="https://ads.example"></iframe><img src="x" onerror="steal()"></body></html>`;

describe("toReadablePage", () => {
    const page = toReadablePage(PAGE, "https://jobs.lever.co/acme/1");

    it("keeps the content and title", () => {
        expect(page.title).toBe("Senior RN Engineer");
        expect(page.html).toContain("<h1>Senior RN Engineer</h1>");
    });

    it("removes scripts, frames, inline handlers and javascript: links", () => {
        expect(page.html).not.toMatch(
            /<script|<iframe|onload=|onerror=|javascript:/i
        );
    });

    it("removes script preloads", () => {
        expect(page.html).not.toMatch(/modulepreload|as="script"/i);
    });

    it("removes meta refresh and the page's own <base>", () => {
        expect(page.html).not.toMatch(/http-equiv|evil\.example/i);
    });

    it("points relative links at the original site", () => {
        expect(page.html).toContain(
            '<base href="https://jobs.lever.co/acme/1">'
        );
    });
});

describe("isBotChallenge", () => {
    it("spots search engine bot checks", () => {
        expect(
            isBotChallenge("<h1>Unfortunately, bots use DuckDuckGo too.</h1>")
        ).toBe(true);
        expect(isBotChallenge("<h1>Senior React Native Engineer</h1>")).toBe(
            false
        );
    });
});
