import type {HapticsPort} from "../application/ports";

/** Browsers have no haptics worth the name: the web stays still. */
export const expoHaptics: HapticsPort = {nudge: () => undefined};
