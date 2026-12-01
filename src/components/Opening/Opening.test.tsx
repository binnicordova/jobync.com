import {fireEvent, render, screen} from "@testing-library/react-native";
import type {ComponentProps} from "react";
import {Opening} from "./Opening";

const props = (
    overrides: Partial<ComponentProps<typeof Opening>> = {}
): ComponentProps<typeof Opening> => ({
    active: true,
    beat: {
        pose: "point",
        ms: 650,
        tally: {label: "Found", from: 0, to: 4},
    },
    // Long past the beat's start: the number has landed.
    beatStartedAt: Date.now() - 10_000,
    centerY: 400,
    pupHeight: 100,
    label: "He read 7 postings and pointed at Linear and Vercel.",
    onSkip: jest.fn(),
    ...overrides,
});

describe("Opening", () => {
    it("shows the number the beat adds up, landing on the den's value", () => {
        render(<Opening {...props()} />);
        expect(screen.getByText("Found")).toBeTruthy();
        expect(screen.getByText("4")).toBeTruthy();
    });

    it("a greeting has no number: nothing to count", () => {
        render(
            <Opening {...props({beat: {pose: "wag", ms: 650}, label: "Hi"})} />
        );
        expect(screen.queryByText("Found")).toBeNull();
    });

    it("a tap anywhere skips it", () => {
        const onSkip = jest.fn();
        render(<Opening {...props({onSkip})} />);
        fireEvent.press(
            screen.getByLabelText(
                "He read 7 postings and pointed at Linear and Vercel."
            )
        );
        expect(onSkip).toHaveBeenCalledTimes(1);
    });
});
