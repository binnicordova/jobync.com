import {act, fireEvent, render, screen} from "@testing-library/react-native";
import type {Pose} from "@/companion/domain/pose";
import {Pup} from "./Pup";

const POSES: Pose[] = [
    "rest",
    "sleep",
    "sniff-air",
    "sniff-trail",
    "point",
    "beg",
    "bay",
    "wag",
    "growl",
    "shake",
    "fetch",
    "walk-past",
    "notice",
];

describe("Pup", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => {
        act(() => jest.runOnlyPendingTimers());
        jest.useRealTimers();
    });

    it.each(POSES)("draws the %s pose as one labelled button", (pose) => {
        render(<Pup pose={pose} label={`Hubert: ${pose}`} still />);
        expect(
            screen.getByRole("button", {name: `Hubert: ${pose}`})
        ).toBeTruthy();
    });

    it("does what the pose is about when activated", () => {
        const onPress = jest.fn();
        render(<Pup pose="beg" label="Hubert begs" onPress={onPress} />);
        fireEvent(screen.getByRole("button"), "accessibilityAction", {
            nativeEvent: {actionName: "activate"},
        });
        expect(onPress).toHaveBeenCalledTimes(1);
    });

    it("offers the sound switch as a long press", () => {
        const onLongPress = jest.fn();
        render(
            <Pup pose="rest" label="Hubert rests" onLongPress={onLongPress} />
        );
        fireEvent(screen.getByRole("button"), "accessibilityAction", {
            nativeEvent: {actionName: "longpress"},
        });
        expect(onLongPress).toHaveBeenCalledTimes(1);
    });

    it("keeps living at rest without throwing as habits come and go", () => {
        render(<Pup pose="rest" label="Hubert rests" seed={9} />);
        act(() => jest.advanceTimersByTime(60_000));
        expect(screen.getByRole("button")).toBeTruthy();
    });
});
