import type {JobVerdict} from "@/models/job";

/** How each verdict looks everywhere it appears (sheet, Analyze button). */
export const VERDICT_DISPLAY: Record<
    JobVerdict,
    {label: string; short: string; color: string}
> = {
    apply: {
        label: "✦ WORTH APPLYING",
        short: "Worth applying",
        color: "#16A34A",
    },
    stretch: {label: "✦ A STRETCH", short: "A stretch", color: "#D97706"},
    skip: {label: "✦ SKIP THIS ONE", short: "Skip this one", color: "#DC2626"},
};
