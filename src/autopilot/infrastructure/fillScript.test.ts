import {JSDOM} from "jsdom";
import type {FillStep, FormField} from "../domain/formFill";
import {
    buildFillScript,
    buildScanScript,
    buildStateScript,
} from "./pageScripts";

type Outcome = {filled: string[]; failed: string[]};
type PageWindow = JSDOM["window"] & {ReactNativeWebView?: unknown};

/** The page's clock runs this much faster, page and script alike. */
const SPEED = 20;

/** A page of its own, as a WebView holds one. */
const pageOf = (html: string): PageWindow => {
    const page = new JSDOM(`<body>${html}</body>`, {runScripts: "outside-only"})
        .window as PageWindow;
    const later = setTimeout;
    page.setTimeout = ((run: () => void, ms = 0) =>
        later(run, ms / SPEED)) as unknown as typeof page.setTimeout;
    return page;
};

/** Runs the fill script on the page as the WebView would, until it reports. */
const fill = (page: PageWindow, steps: readonly FillStep[]) =>
    new Promise<Outcome>((resolve, reject) => {
        page.ReactNativeWebView = {
            postMessage: (data: string) => {
                const message = JSON.parse(data);
                if (message.type === "AP_FILL") resolve(message.outcome);
            },
        };
        page.eval(buildFillScript(1, steps, {}));
        setTimeout(
            () => reject(new Error("the fill script never reported")),
            5000
        );
    });

const field = (page: PageWindow, id: string) =>
    page.document.querySelector(
        `[data-jobync-field="${id}"]`
    ) as HTMLInputElement;

describe("the fill script", () => {
    it("types back a field the page wiped after the fill, and counts it filled", async () => {
        const page = pageOf('<input data-jobync-field="name" />');
        // Like Ashby reading the uploaded resume: one rewrite, a moment later.
        let wiped = false;
        field(page, "name").addEventListener("input", () => {
            if (wiped) return;
            wiped = true;
            page.setTimeout(() => {
                field(page, "name").value = "";
            }, 500);
        });
        const outcome = await fill(page, [{id: "name", value: "Alex Rivera"}]);
        expect(field(page, "name").value).toBe("Alex Rivera");
        expect(outcome).toEqual({filled: ["name"], failed: []});
    });

    it("finds a field the form rebuilt, by its own name, and fills it", async () => {
        // Ashby replaces its inputs after reading the resume: the scan's mark
        // is gone, the field's name stays.
        const page = pageOf(
            '<div id="slot"><input name="_systemfield_name" data-jobync-field="f0" /></div>'
        );
        (page as unknown as {__jobyncLocators: unknown}).__jobyncLocators = {
            f0: {name: "_systemfield_name", id: "", group: false},
        };
        let rebuilt = false;
        field(page, "f0").addEventListener("input", () => {
            if (rebuilt) return;
            rebuilt = true;
            page.setTimeout(() => {
                const slot = page.document.getElementById("slot");
                if (slot) slot.innerHTML = '<input name="_systemfield_name" />';
            }, 300);
        });
        const outcome = await fill(page, [{id: "f0", value: "Alex Rivera"}]);
        const input = page.document.querySelector(
            '[name="_systemfield_name"]'
        ) as HTMLInputElement;
        expect(input.value).toBe("Alex Rivera");
        expect(outcome).toEqual({filled: ["f0"], failed: []});
    });

    it("accepts the same answer the page rewrote in its own casing", async () => {
        const page = pageOf('<input data-jobync-field="name" />');
        let rewritten = false;
        field(page, "name").addEventListener("input", () => {
            if (rewritten) return;
            rewritten = true;
            page.setTimeout(() => {
                field(page, "name").value = "ALEX RIVERA";
            }, 400);
        });
        const outcome = await fill(page, [{id: "name", value: "Alex Rivera"}]);
        expect(outcome.filled).toEqual(["name"]);
    });

    it("still reports a field that never keeps the answer, instead of claiming it", async () => {
        const page = pageOf('<input data-jobync-field="email" />');
        field(page, "email").addEventListener("input", () => {
            field(page, "email").value = "";
        });
        const outcome = await fill(page, [{id: "email", value: "a@b.co"}]);
        expect(outcome).toEqual({filled: [], failed: ["email"]});
    });

    describe("a list that loads as you type", () => {
        const cityPage = (
            results: readonly string[] | ((query: string) => readonly string[])
        ) => {
            const page = pageOf(`
                <div class="field-container">
                    <span id="shown"></span>
                    <input role="combobox" aria-controls="results" data-jobync-field="location" />
                </div>
                <ul id="results" role="listbox"></ul>`);
            const list = page.document.getElementById("results") as HTMLElement;
            const input = field(page, "location");
            input.addEventListener("input", () => {
                if (!input.value) return;
                page.setTimeout(() => {
                    const found =
                        typeof results === "function"
                            ? results(input.value)
                            : results;
                    list.innerHTML = found
                        .map((text) => `<li role="option">${text}</li>`)
                        .join("");
                    for (const option of Array.from(list.children)) {
                        option.addEventListener("click", () => {
                            const shown = page.document.getElementById("shown");
                            if (shown) shown.textContent = option.textContent;
                            list.innerHTML = "";
                        });
                    }
                }, 400);
            });
            return page;
        };
        const shown = (page: PageWindow) =>
            page.document.getElementById("shown")?.textContent;

        it("types the city and picks the result that says it", async () => {
            const page = cityPage([
                "Lima, Ohio, United States",
                "Lima, Peru",
                "Limassol, Cyprus",
            ]);
            const outcome = await fill(page, [
                {id: "location", choose: "Lima, Peru"},
            ]);
            expect(shown(page)).toBe("Lima, Peru");
            expect(outcome.filled).toEqual(["location"]);
        });

        it("takes the result that says the most of the answer when none says all of it", async () => {
            const page = cityPage([
                "Lima, Ohio, United States",
                "Lima Province, Peru",
            ]);
            const outcome = await fill(page, [
                {id: "location", choose: "Lima, Peru"},
            ]);
            expect(shown(page)).toBe("Lima Province, Peru");
            expect(outcome.filled).toEqual(["location"]);
        });

        it("picks Other when the list doesn't know the answer", async () => {
            const schools = (query: string) =>
                /^other/i.test(query)
                    ? ["Other"]
                    : query.length > 2
                      ? []
                      : ["Harvard University"];
            const page = cityPage(schools);
            const outcome = await fill(page, [
                {id: "location", choose: "TECSUP University"},
            ]);
            expect(shown(page)).toBe("Other");
            expect(outcome.filled).toEqual(["location"]);
        });

        it("gives up when nothing it found starts with the answer", async () => {
            const page = cityPage(["Toronto, Canada"]);
            const outcome = await fill(page, [
                {id: "location", choose: "Lima, Peru"},
            ]);
            expect(outcome.failed).toEqual(["location"]);
        });
    });
});

/** Runs the scan as the WebView would; every element has a size, as on screen. */
const scan = (page: PageWindow, known: readonly string[] = []) =>
    new Promise<FormField[]>((resolve, reject) => {
        page.HTMLElement.prototype.getBoundingClientRect = () =>
            ({width: 100, height: 20, top: 0, left: 0}) as DOMRect;
        page.ReactNativeWebView = {
            postMessage: (data: string) => {
                const message = JSON.parse(data);
                if (message.type === "AP_SCAN") resolve(message.scan.fields);
                if (message.type === "AP_ERROR")
                    reject(new Error(message.message));
            },
        };
        page.eval(buildScanScript(1, known));
        setTimeout(() => reject(new Error("the scan never reported")), 5000);
    });

describe("the scan, read again after a fill", () => {
    it("gives a question that appeared later an id of its own", async () => {
        const page = pageOf(
            '<form><label for="a">Do you need a visa?</label><select id="a" required><option></option><option>Yes</option><option>No</option></select><input type="email" name="email" /></form>'
        );
        const first = await scan(page);
        // Answering "Yes" reveals a follow-up question.
        const follow = page.document.createElement("input");
        follow.setAttribute("aria-label", "Which visa?");
        follow.required = true;
        page.document.querySelector("form")?.appendChild(follow);
        const again = await scan(
            page,
            first.map((item) => item.id)
        );
        const ids = again.map((item) => item.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(again.find((item) => item.label === "Which visa?")?.id).not.toBe(
            first[0].id
        );
    });

    it("says which fields hold an answer and which the form marks wrong", async () => {
        const page = pageOf(
            '<form><div class="field"><label for="n">Name</label><input id="n" required value="Ana" /></div><div class="field"><label for="c">City</label><input id="c" required /><span class="error-message">City is required</span></div><input type="email" name="email" /></form>'
        );
        const fields = await scan(page);
        const name = fields.find((item) => item.label === "Name");
        const city = fields.find((item) => item.label === "City");
        expect(name).toMatchObject({answered: true, invalid: false});
        expect(city).toMatchObject({answered: false, invalid: true});
    });
});

describe("the page after Send", () => {
    it("reads the end of a long page, where the form's own message is", async () => {
        const page = pageOf(
            `<h1>Senior Frontend Engineer</h1><p>${"About the role. ".repeat(400)}</p><div role="alert">Thank you for applying to LastPass</div>`
        );
        page.HTMLElement.prototype.getBoundingClientRect = () =>
            ({width: 100, height: 20, top: 0, left: 0}) as DOMRect;
        Object.defineProperty(page.HTMLElement.prototype, "innerText", {
            get() {
                return (this as HTMLElement).textContent;
            },
        });
        const state = await new Promise<{text: string}>((resolve) => {
            page.ReactNativeWebView = {
                postMessage: (data: string) => {
                    const message = JSON.parse(data);
                    if (message.type === "AP_STATE") resolve(message);
                },
            };
            page.eval(buildStateScript(1));
        });
        expect(state.text).toContain("Senior Frontend Engineer");
        expect(state.text).toContain("Thank you for applying to LastPass");
    });
});

describe("the send button the scan marks", () => {
    const marked = (page: PageWindow) =>
        page.document.querySelector('[data-jobync-submit="1"]')?.textContent;

    it("is the form's own, never an Apply button that scrolls to it", async () => {
        // Greenhouse's embedded board: "Apply" up top, the form below.
        const page = pageOf(
            '<header><button type="button">Apply</button></header><form><label for="e">Email</label><input id="e" type="email" required /><button type="submit">Submit application</button></form>'
        );
        await scan(page);
        expect(marked(page)).toBe("Submit application");
    });

    it("takes a button after the fields when the page has no form element", async () => {
        const page = pageOf(
            '<button>Apply</button><div><label for="e">Email</label><input id="e" type="email" /></div><div role="button">Submit Application</div>'
        );
        await scan(page);
        expect(marked(page)).toBe("Submit Application");
    });

    it("marks nothing when the only Apply is above the fields", async () => {
        const page = pageOf(
            '<button>Apply</button><div><label for="e">Email</label><input id="e" type="email" /></div>'
        );
        await scan(page);
        expect(marked(page)).toBeUndefined();
    });
});
