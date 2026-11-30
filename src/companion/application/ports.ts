/** What the companion can make the device do. Adapters live in infrastructure. */

export type Sound = "bay" | "whine" | "growl";

export type Nudge = "light" | "success" | "warning";

export type VoicePort = {readonly play: (sound: Sound) => void};

export type HapticsPort = {readonly nudge: (nudge: Nudge) => void};

export type CompanionPorts = {
    readonly voice: VoicePort;
    readonly haptics: HapticsPort;
    /** The person's choice, read at the moment of the sound. */
    readonly soundOn: () => boolean;
};
