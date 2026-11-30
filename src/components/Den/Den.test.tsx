import {fireEvent, render, screen} from "@testing-library/react-native";
import type {ComponentProps} from "react";
import {Den} from "./Den";

const props = (
    overrides: Partial<ComponentProps<typeof Den>> = {}
): ComponentProps<typeof Den> => ({
    stage: "den",
    brief: {
        headline: "3 questions",
        detail: "2 applications wait",
        action: {kind: "answer", label: "Answer"},
        quiet: {kind: "search", label: "Search now"},
    },
    notice: {
        label: "Rehearsal",
        hint: "Rehearsal build: forms are filled, never sent.",
    },
    slot: 200,
    topInset: 0,
    bottomInset: 0,
    stats: [
        {value: 1, label: "Sent"},
        {value: 2, label: "Found"},
        {value: 8, label: "Read"},
    ],
    storyLabel: "He read 8 postings and pointed at G2i and CookUnity.",
    first: "First match: G2i",
    logCount: 14,
    code: null,
    onAction: jest.fn(),
    onLog: jest.fn(),
    onBrowse: jest.fn(),
    onEditAnswers: jest.fn(),
    onSheetTop: jest.fn(),
    ...overrides,
});

describe("Den", () => {
    it("shows where things stand, the one thing to do, and the trail in numbers", () => {
        const onAction = jest.fn();
        render(<Den {...props({onAction})} />);
        expect(screen.getByRole("header", {name: "3 questions"})).toBeTruthy();
        expect(screen.getByText("8")).toBeTruthy();
        expect(screen.getByText("First match: G2i")).toBeTruthy();
        // The sentences stay, for screen readers.
        expect(
            screen.getByLabelText(
                "He read 8 postings and pointed at G2i and CookUnity."
            )
        ).toBeTruthy();
        fireEvent.press(screen.getByRole("button", {name: "Answer"}));
        expect(onAction).toHaveBeenCalledWith({
            kind: "answer",
            label: "Answer",
        });
    });

    it("keeps the rehearsal capsule on both stages, with the full meaning for screen readers", () => {
        const {rerender} = render(<Den {...props()} />);
        expect(screen.getByText("Rehearsal")).toBeTruthy();
        expect(
            screen.getByLabelText(
                "Rehearsal build: forms are filled, never sent."
            )
        ).toBeTruthy();
        rerender(<Den {...props({stage: "trail"})} />);
        expect(screen.getByText("Rehearsal")).toBeTruthy();
    });

    it("shows no capsule in a build that sends", () => {
        render(<Den {...props({notice: null})} />);
        expect(screen.queryByText("Rehearsal")).toBeNull();
    });

    it("drops the numbers and the log on the trail, and stops the run", () => {
        const onAction = jest.fn();
        render(
            <Den
                {...props({
                    stage: "trail",
                    onAction,
                    brief: {
                        headline: "Reading G2i",
                        detail: "2 of 8 · 1 found",
                        quiet: {kind: "stop", label: "Stop"},
                    },
                })}
            />
        );
        expect(screen.getByText("2 of 8 · 1 found")).toBeTruthy();
        expect(screen.queryByText("Trail log")).toBeNull();
        expect(screen.queryByText("Read")).toBeNull();
        fireEvent.press(screen.getByRole("button", {name: "Stop"}));
        expect(onAction).toHaveBeenCalledWith({kind: "stop", label: "Stop"});
    });

    it("opens the log and the two quiet doors", () => {
        const onLog = jest.fn();
        const onBrowse = jest.fn();
        const onEditAnswers = jest.fn();
        render(<Den {...props({onLog, onBrowse, onEditAnswers})} />);
        fireEvent.press(screen.getByRole("button", {name: "Trail log"}));
        fireEvent.press(
            screen.getByRole("button", {name: "Browse jobs yourself"})
        );
        fireEvent.press(
            screen.getByRole("button", {
                name: "Your answers for application forms",
            })
        );
        expect(onLog).toHaveBeenCalled();
        expect(onBrowse).toHaveBeenCalled();
        expect(onEditAnswers).toHaveBeenCalled();
    });
});
