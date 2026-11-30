import {
    type AudioPlayer,
    createAudioPlayer,
    setAudioModeAsync,
} from "expo-audio";
import type {Sound, VoicePort} from "../application/ports";

const CLIPS: Readonly<Record<Sound, number>> = {
    bay: require("../../../assets/sounds/pup-bay.wav"),
    whine: require("../../../assets/sounds/pup-whine.wav"),
    growl: require("../../../assets/sounds/pup-growl.wav"),
};

/** He is a companion, not a ringtone: quieter than the page, never over the silent switch. */
const VOLUME = 0.6;

let players: Partial<Record<Sound, AudioPlayer>> = {};
let configured = false;

/**
 * Players are made on the first sound, never at import: the web build renders
 * on the server first, where there is no audio. Playback mixes with whatever
 * else is playing and stays quiet in silent mode. A browser that blocks a
 * sound before the person has touched the page just stays quiet too.
 */
const playerFor = (sound: Sound): AudioPlayer => {
    if (!configured) {
        configured = true;
        setAudioModeAsync({
            playsInSilentMode: false,
            interruptionMode: "mixWithOthers",
            shouldPlayInBackground: false,
        }).catch(() => undefined);
    }
    const existing = players[sound];
    if (existing) return existing;
    const player = createAudioPlayer(CLIPS[sound]);
    player.volume = VOLUME;
    players = {...players, [sound]: player};
    return player;
};

export const expoVoice: VoicePort = {
    play: (sound) => {
        try {
            const player = playerFor(sound);
            player
                .seekTo(0)
                .then(() => player.play())
                .catch(() => undefined);
        } catch {
            // No audio here (server render, a blocked context): he stays quiet.
        }
    },
};
