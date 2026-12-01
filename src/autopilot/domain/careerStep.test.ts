import {aimUp, isOneLevelUp, NEXT_LEVELS} from "./careerStep";
import type {Lead} from "./lead";
import {payFloorOf, payNudge} from "./pay";
import {NEXT_LEVEL_SHARE, rankLeads, type SearchPlan} from "./searchPlan";

const NOW = 1_000_000_000_000;

const plan: SearchPlan = {
    roles: ["Mobile Engineer", "React Native Developer"],
    skills: ["React Native", "TypeScript"],
    locations: [],
    remoteOk: true,
};

const lead = (
    id: string,
    title: string,
    text = "React Native TypeScript"
): Lead => ({
    id,
    board: "ashby",
    // One company each, so the per-company cap never decides these tests.
    company: `Company ${id}`,
    title,
    location: "Remote",
    postingUrl: `https://x/${id}`,
    applyUrl: `https://x/${id}/apply`,
    text,
    postedAt: NOW,
});

describe("aiming one level up", () => {
    it("adds the next level's titles to the plan, keeping its roles", () => {
        const aimed = aimUp(plan, "Senior Mobile Engineer");
        expect(aimed.roles).toEqual(plan.roles);
        expect(aimed.step).toEqual({
            from: "senior",
            to: ["staff", "lead"],
            roles: [
                "Staff Mobile Engineer",
                "Staff React Native Developer",
                "Lead Mobile Engineer",
            ],
        });
    });

    it("reads a title with no level word as mid, one step below senior", () => {
        expect(aimUp(plan, "Software Engineer").step?.to).toEqual(["senior"]);
        expect(
            aimUp({...plan, roles: ["Senior Mobile Engineer"]}, "Engineer").step
                ?.roles
        ).toEqual(["Senior Mobile Engineer"]);
    });

    it("leaves the plan as it is without a title or at the top", () => {
        expect(aimUp(plan, undefined)).toBe(plan);
        expect(aimUp(plan, "  ")).toBe(plan);
        expect(aimUp(plan, "Staff Engineer")).toBe(plan);
        expect(NEXT_LEVELS.manager).toEqual([]);
    });

    it("knows a posting one level up by its title", () => {
        const aimed = aimUp(plan, "Senior Mobile Engineer");
        expect(isOneLevelUp(aimed, "Staff Mobile Engineer")).toBe(true);
        expect(isOneLevelUp(aimed, "Mobile Tech Lead")).toBe(true);
        expect(isOneLevelUp(aimed, "Senior Mobile Engineer")).toBe(false);
        expect(isOneLevelUp(plan, "Staff Mobile Engineer")).toBe(false);
    });
});

describe("the step up in a run", () => {
    const aimed = aimUp(plan, "Senior Mobile Engineer");
    const pick = (leads: Lead[], limit: number) =>
        rankLeads(aimed, leads, limit, NOW, undefined, undefined, (item) =>
            isOneLevelUp(aimed, item.title)
        ).map((item) => item.lead.id);

    const current = Array.from({length: 8}, (_, i) =>
        lead(`now${i}`, "Senior Mobile Engineer")
    );
    // Same fit on paper, but listed last: without seats they'd never get in.
    const nextUp = Array.from({length: 8}, (_, i) =>
        lead(`up${i}`, "Staff Mobile Engineer", "Mobile")
    );

    it("keeps a bounded share of seats for the next level", () => {
        const picked = pick([...current, ...nextUp], 8);
        const up = picked.filter((id) => id.startsWith("up"));
        expect(up).toHaveLength(Math.floor(8 * NEXT_LEVEL_SHARE));
        expect(picked).toHaveLength(8);
    });

    it("never takes the current level's place beyond that share", () => {
        const strongUp = nextUp.map((item) => ({
            ...item,
            text: "React Native TypeScript",
        }));
        const picked = pick([...strongUp, ...current], 8);
        expect(picked.filter((id) => id.startsWith("now"))).toHaveLength(
            8 - Math.floor(8 * NEXT_LEVEL_SHARE)
        );
    });

    it("fills the run from the next level only when nothing else is left", () => {
        const picked = pick([...current.slice(0, 3), ...nextUp], 8);
        expect(picked.filter((id) => id.startsWith("now"))).toHaveLength(3);
        expect(picked).toHaveLength(8);
    });

    it("ranks exactly as before without a current title", () => {
        const leads = [...current.slice(0, 4), ...nextUp.slice(0, 4)];
        expect(
            rankLeads(plan, leads, 4, NOW, undefined, undefined, (item) =>
                isOneLevelUp(plan, item.title)
            )
        ).toEqual(rankLeads(plan, leads, 4, NOW));
    });
});

describe("the pay floor in a run", () => {
    const floor = payFloorOf("$120,000");
    const pick = (leads: Lead[]) =>
        rankLeads(plan, leads, leads.length, NOW, undefined, (item) =>
            payNudge(floor, item.text)
        ).map((item) => item.lead.id);

    it("lifts a posting paying above the ask, and drops none for lacking a range", () => {
        const picked = pick([
            lead("silent", "Mobile Engineer", "React Native TypeScript"),
            lead(
                "paysMore",
                "Mobile Engineer",
                "React Native TypeScript\nSalary: $140,000 - $170,000"
            ),
            lead(
                "paysLess",
                "Mobile Engineer",
                "React Native TypeScript\nSalary: $70,000 - $90,000"
            ),
        ]);
        expect(picked).toEqual(["paysMore", "silent", "paysLess"]);
    });
});
