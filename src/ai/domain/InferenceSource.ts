/**
 * Where a generation actually ran. This is reported back from the provider,
 * never assumed from the route we asked for (a hybrid provider may fall back).
 */
export type InferenceSource = "on-device" | "cloud";

export const INFERENCE_SOURCE_LABEL: Record<InferenceSource, string> = {
    "on-device": "On this device",
    cloud: "Cloud",
};
