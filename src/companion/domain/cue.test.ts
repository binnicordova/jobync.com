import {current, hear, isPanting, NO_CUES} from "./cue";
import {BAY_COOLDOWN_MS, HOLDS, PANT_MS} from "./tuning";

describe("hear", () => {
    it("holds a cue, then lets it go", () => {
        const {state, accepted} = hear(NO_CUES, {kind: "point"}, 1000);
        expect(accepted?.kind).toBe("point");
        expect(current(state, 1000 + HOLDS.point - 1)?.kind).toBe("point");
        expect(current(state, 1000 + HOLDS.point)).toBeNull();
    });

    it("turns a bay inside the cooldown into a wag, and bays again after it", () => {
        const first = hear(NO_CUES, {kind: "bay"}, 0).state;
        expect(
            hear(first, {kind: "bay"}, BAY_COOLDOWN_MS - 100).accepted?.kind
        ).toBe("wag");
        expect(hear(first, {kind: "bay"}, BAY_COOLDOWN_MS).accepted?.kind).toBe(
            "bay"
        );
    });

    it("drops a weaker cue while a stronger one holds", () => {
        const begging = hear(NO_CUES, {kind: "beg"}, 0).state;
        const point = hear(begging, {kind: "point"}, 100);
        expect(point.accepted).toBeNull();
        expect(point.state).toBe(begging);
    });

    it("lets a stronger cue interrupt", () => {
        const pointing = hear(NO_CUES, {kind: "point"}, 0).state;
        expect(hear(pointing, {kind: "bay"}, 100).accepted?.kind).toBe("bay");
    });

    it("pants after the bay, not during it", () => {
        const bayed = hear(NO_CUES, {kind: "bay"}, 0).state;
        expect(isPanting(bayed, HOLDS.bay - 1)).toBe(false);
        expect(isPanting(bayed, HOLDS.bay + 1)).toBe(true);
        expect(isPanting(bayed, HOLDS.bay + PANT_MS)).toBe(false);
    });
});
