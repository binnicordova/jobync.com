import {act, renderHook, waitFor} from "@testing-library/react-native";
import {getDefaultStore} from "jotai";
import type {Trail} from "@/companion/domain/story";
import {applicationsAtom} from "@/stores/autopilotStore";
import {
    pupOpenedAtAtom,
    pupToldAtom,
    pupTrailAtom,
} from "@/stores/companionStore";
import {useOpening} from "./useOpening";

// The opening plays for sighted use; a screen reader skips it.
jest.mock("./useScreenReader", () => ({useScreenReader: () => false}));
jest.mock("@react-native-async-storage/async-storage", () =>
    require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

const HOUR = 60 * 60 * 1000;

const trailEndedAt = (endedAt: number): Trail => ({
    startedAt: endedAt - HOUR,
    endedAt,
    read: 7,
    pointed: ["Linear", "Vercel"],
    walkedPast: 5,
    growled: 0,
    sent: ["Linear"],
    brought: [],
    asked: 0,
    lost: 0,
    firsts: [],
});

const store = getDefaultStore();

/** Atoms read storage again when mounted; the stored value is what counts. */
const told = async () => await store.get(pupToldAtom);

describe("useOpening", () => {
    beforeEach(async () => {
        await act(async () => {
            store.set(applicationsAtom, []);
            store.set(pupTrailAtom, null);
            store.set(pupToldAtom, 0);
            store.set(pupOpenedAtAtom, Date.now() - 10 * 60 * 1000);
        });
    });

    it("never counts a trail that loads late as seen live", async () => {
        renderHook(() => useOpening({ready: false, still: false}));
        // Mounting reads storage again; let that settle first.
        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 0));
        });
        await act(async () => {
            store.set(pupTrailAtom, trailEndedAt(Date.now() - HOUR));
        });
        expect(await told()).toBe(0);
    });

    it("marks a trail told when it ends while the app is in front", async () => {
        const hook = renderHook(() => useOpening({ready: true, still: false}));
        await waitFor(() => expect(hook.result.current.done).toBe(true));

        const live = trailEndedAt(Date.now() + 1000);
        await act(async () => {
            store.set(pupTrailAtom, live);
        });
        await waitFor(async () => expect(await told()).toBe(live.endedAt));
    });

    it("skips every beat under Reduce Motion", async () => {
        await act(async () => {
            store.set(pupTrailAtom, trailEndedAt(Date.now() - HOUR));
        });
        const hook = renderHook(() => useOpening({ready: true, still: true}));
        await waitFor(() => expect(hook.result.current.done).toBe(true));
        expect(hook.result.current.beat).toBeNull();
    });
});
