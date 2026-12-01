import {render, screen} from "@testing-library/react-native";
import type {Application} from "@/autopilot/domain/application";
import {TrailLogSheet} from "./TrailLogSheet";

jest.mock("react-native-safe-area-context", () => ({
    useSafeAreaInsets: () => ({top: 0, bottom: 0, left: 0, right: 0}),
}));

const judged = (
    id: string,
    updatedAt: number,
    evidence: Application["evidence"]
): Application => ({
    id,
    posting: {
        board: "ashby",
        company: id,
        title: "Mobile Engineer",
        location: "Remote",
        postingUrl: `https://x/${id}`,
        applyUrl: `https://x/${id}/apply`,
    },
    status: "passed",
    verdict: "stretch",
    evidence,
    updatedAt,
});

const sheet = (applications: Application[]) =>
    render(
        <TrailLogSheet
            visible
            chapters={[]}
            applications={applications}
            onOpen={jest.fn()}
            onClose={jest.fn()}
        />
    );

describe("TrailLogSheet", () => {
    it("lists skills to grow in the latest posting's own words", () => {
        sheet([
            judged("Linear", 2, [
                {
                    text: "Kubernetes",
                    quote: "You run Kubernetes in production.",
                },
            ]),
            judged("Ramp", 1, [
                {
                    text: "Kubernetes experience",
                    quote: "Experience operating Kubernetes at scale.",
                },
            ]),
        ]);
        expect(screen.getByText("Skills to grow")).toBeTruthy();
        expect(
            screen.getByText("“You run Kubernetes in production.”")
        ).toBeTruthy();
        expect(screen.getByText("Kubernetes · 2 postings")).toBeTruthy();
    });

    it("shows no list while only one posting asks", () => {
        sheet([
            judged("Linear", 1, [
                {
                    text: "Kubernetes",
                    quote: "You run Kubernetes in production.",
                },
            ]),
        ]);
        expect(screen.queryByText("Skills to grow")).toBeNull();
    });
});
