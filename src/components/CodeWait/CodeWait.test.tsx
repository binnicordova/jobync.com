import {fireEvent, render, screen} from "@testing-library/react-native";
import {CodeWait} from "./CodeWait";

describe("CodeWait", () => {
    it("keeps the paste field while it reads codes, for the email that never notifies", () => {
        const onSubmit = jest.fn();
        render(
            <CodeWait
                readerAvailable
                readerOn
                onAllowReading={jest.fn()}
                onSubmit={onSubmit}
            />
        );
        expect(screen.queryByText("Read codes for me")).toBeNull();
        fireEvent.changeText(
            screen.getByLabelText("Security code"),
            "81667273"
        );
        fireEvent(screen.getByLabelText("Security code"), "submitEditing");
        expect(onSubmit).toHaveBeenCalledWith("81667273");
    });

    it("offers to read codes when it may and doesn't yet", () => {
        render(
            <CodeWait
                readerAvailable
                readerOn={false}
                onAllowReading={jest.fn()}
                onSubmit={jest.fn()}
            />
        );
        expect(screen.getByText("Read codes for me")).toBeTruthy();
    });
});
