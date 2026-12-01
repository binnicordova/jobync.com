import type {EvidencedClaim} from "@/career/domain/evidence";
import type {Application} from "./application";
import {RECENT_JUDGED, skillKey, skillsToGrow} from "./skillsToGrow";

const judged = (
    id: string,
    updatedAt: number,
    evidence: readonly EvidencedClaim[],
    verdict: Application["verdict"] = "apply"
): Application => ({
    id,
    posting: {
        board: "ashby",
        company: `Company ${id}`,
        title: "Mobile Engineer",
        location: "Remote",
        postingUrl: `https://x/${id}`,
        applyUrl: `https://x/${id}/apply`,
    },
    status: verdict === "skip" ? "passed" : "sent",
    verdict,
    evidence,
    updatedAt,
});

const k8s = (quote = "You run Kubernetes clusters in production.") => ({
    text: "Kubernetes experience",
    quote,
});

describe("skills to grow", () => {
    it("names one skill the same however the model words it", () => {
        expect(skillKey("Kubernetes experience")).toBe(skillKey("Kubernetes"));
        expect(skillKey("3+ years of Kubernetes")).toBe("kubernetes");
        expect(skillKey("Experience with GraphQL and Go")).toBe(
            skillKey("Go and GraphQL")
        );
        expect(skillKey("Experience")).toBe("");
    });

    it("counts each posting once and keeps the latest posting's words", () => {
        const skills = skillsToGrow([
            judged("a", 1, [k8s("Older Kubernetes sentence here.")]),
            judged("b", 3, [
                k8s("Newest Kubernetes sentence here."),
                {text: "Kubernetes", quote: "Same posting, same skill again."},
            ]),
            judged("c", 2, [
                {text: "3+ years of Kubernetes", quote: "x".repeat(20)},
            ]),
        ]);
        expect(skills).toEqual([
            {
                skill: "Kubernetes",
                quote: "Newest Kubernetes sentence here.",
                postings: 3,
            },
        ]);
    });

    it("shows only what two or more postings ask for, most asked first", () => {
        const skills = skillsToGrow([
            judged("a", 6, [
                k8s(),
                {text: "Swift", quote: "You ship iOS apps in Swift."},
            ]),
            judged("b", 5, [
                k8s(),
                {text: "Swift", quote: "Swift on iOS, daily."},
            ]),
            judged("c", 4, [
                k8s(),
                {text: "GraphQL", quote: "Our API is GraphQL."},
            ]),
            judged("d", 3, [
                {text: "GraphQL", quote: "GraphQL federation work."},
            ]),
            judged("e", 2, [{text: "Rust", quote: "Some Rust services too."}]),
            judged("f", 1, [
                {text: "Elixir", quote: "Elixir back end."},
                {text: "Swift", quote: "Swift, please."},
            ]),
        ]);
        expect(skills.map((item) => [item.skill, item.postings])).toEqual([
            ["Kubernetes experience", 3],
            ["Swift", 3],
            ["GraphQL", 2],
        ]);
    });

    it("never counts a dealbreaker, a gate or an unquoted claim", () => {
        const citizenship = {
            text: "US citizenship",
            quote: "Must be a US citizen to apply.",
        };
        const skills = skillsToGrow([
            judged("a", 2, [citizenship], "skip"),
            judged("b", 1, [citizenship], "skip"),
            {...judged("c", 3, [citizenship]), verdict: undefined},
            judged("d", 4, [{text: "Kotlin", quote: null}]),
            judged("e", 5, [{text: "Kotlin", quote: null}]),
        ]);
        expect(skills).toEqual([]);
    });

    it("looks only at the most recently judged postings", () => {
        const recent = Array.from({length: RECENT_JUDGED}, (_, i) =>
            judged(`new${i}`, 100 + i, [])
        );
        const old = [judged("o1", 1, [k8s()]), judged("o2", 2, [k8s()])];
        expect(skillsToGrow([...old, ...recent])).toEqual([]);
        expect(skillsToGrow([...old, ...recent.slice(1)])).toEqual([]);
        expect(skillsToGrow([...old, ...recent.slice(2)])).toHaveLength(1);
    });
});
