import {fireEvent, render, screen} from "@testing-library/react-native";
import {AccessSheet} from "./AccessSheet";
import {shouldAskForCodes} from "./whenToAsk";

// His perch reads the saved seed from the phone's storage.
jest.mock("@/components/Pup/PupPerch", () => ({
    PupPerch: () => null,
    perchRoom: () => 70,
}));
jest.mock("react-native-safe-area-context", () => ({
    useSafeAreaInsets: () => ({top: 0, bottom: 0, left: 0, right: 0}),
}));

describe("when Hubert asks to read codes", () => {
    const ready = {
        supported: true,
        on: false,
        asked: false,
        hasProfile: true,
        busy: false,
        otherSheet: false,
    };

    it("asks once, after the resume, with nothing else on screen", () => {
        expect(shouldAskForCodes(ready)).toBe(true);
        expect(shouldAskForCodes({...ready, asked: true})).toBe(false);
        expect(shouldAskForCodes({...ready, hasProfile: false})).toBe(false);
        expect(shouldAskForCodes({...ready, busy: true})).toBe(false);
        expect(shouldAskForCodes({...ready, otherSheet: true})).toBe(false);
    });

    it("never asks where the phone can't grant it, or once it's granted", () => {
        expect(shouldAskForCodes({...ready, supported: false})).toBe(false);
        expect(shouldAskForCodes({...ready, on: true})).toBe(false);
    });
});

describe("AccessSheet", () => {
    it("closes on a tap outside, like any sheet", () => {
        const onLater = jest.fn();
        render(<AccessSheet visible onAllow={jest.fn()} onLater={onLater} />);
        fireEvent.press(screen.getByLabelText("Close"));
        expect(onLater).toHaveBeenCalled();
    });

    it("says why in two lines, then hands over to Android's switch", () => {
        const onAllow = jest.fn();
        const onLater = jest.fn();
        render(<AccessSheet visible onAllow={onAllow} onLater={onLater} />);
        expect(screen.getByText("Let Hubert read codes")).toBeTruthy();
        expect(
            screen.getByText(/reads it from the notification and finishes/)
        ).toBeTruthy();
        fireEvent.press(screen.getByText("Allow"));
        expect(onAllow).toHaveBeenCalled();
        fireEvent.press(screen.getByText("Not now"));
        expect(onLater).toHaveBeenCalled();
    });
});
