import {isJobPostingUrl, toNavigableUrl, unwrapRedirectLink} from "./jobPage";

describe("isJobPostingUrl", () => {
    it.each([
        "https://job-boards.eu.greenhouse.io/growwreferrals/jobs/4981123101",
        "https://www.linkedin.com/jobs/view/4012345678/",
        "https://jobs.lever.co/acme/5f1c2d3e-react-native",
        "https://jobs.ashbyhq.com/acme/1234-abcd",
        "https://acme.com/careers/senior-mobile-engineer",
    ])("detects %s", (url) => {
        expect(isJobPostingUrl(url)).toBe(true);
    });

    it.each([
        "https://www.google.com/search?q=react+native+jobs",
        "https://google.com",
        "https://news.ycombinator.com/item?id=1",
        "https://www.googlereact%20native/",
        "about:blank",
    ])("ignores %s", (url) => {
        expect(isJobPostingUrl(url)).toBe(false);
    });
});

describe("toNavigableUrl", () => {
    it("keeps full URLs", () => {
        expect(toNavigableUrl("https://acme.com/jobs/1")).toBe(
            "https://acme.com/jobs/1"
        );
    });

    it("adds https to bare domains", () => {
        expect(toNavigableUrl("greenhouse.io/acme/jobs/1")).toBe(
            "https://greenhouse.io/acme/jobs/1"
        );
    });

    it("searches anything with spaces, even if it has a scheme", () => {
        expect(toNavigableUrl("https://www.google react native jobs")).toBe(
            "https://www.google.com/search?q=https%3A%2F%2Fwww.google%20react%20native%20jobs"
        );
    });

    it("searches plain words", () => {
        expect(toNavigableUrl("expo")).toBe(
            "https://www.google.com/search?q=expo"
        );
    });

    it("ignores empty input", () => {
        expect(toNavigableUrl("   ")).toBeNull();
    });
});

describe("toNavigableUrl with another search engine", () => {
    it("uses the given search URL", () => {
        expect(
            toNavigableUrl(
                "react native jobs",
                "https://html.duckduckgo.com/html/?q="
            )
        ).toBe("https://html.duckduckgo.com/html/?q=react%20native%20jobs");
    });
});

describe("unwrapRedirectLink", () => {
    it("opens the real page behind a DuckDuckGo result", () => {
        expect(
            unwrapRedirectLink(
                "https://duckduckgo.com/l/?uddg=https%3A%2F%2Fjobs.lever.co%2Facme%2F1&rut=x"
            )
        ).toBe("https://jobs.lever.co/acme/1");
    });

    it("opens the real page behind a Google result", () => {
        expect(
            unwrapRedirectLink(
                "https://www.google.com/url?q=https://acme.com/jobs/2&sa=U"
            )
        ).toBe("https://acme.com/jobs/2");
    });

    it("leaves ordinary links alone", () => {
        expect(unwrapRedirectLink("https://acme.com/jobs/2")).toBe(
            "https://acme.com/jobs/2"
        );
    });
});
