import {atomWithStorage} from "jotai/utils";
import type {Firsts, Trail} from "@/companion/domain/story";
import {storage} from "@/utils/storage";

/** The person's choice: his sounds on or off. Haptics follow the system. */
export const pupSoundAtom = atomWithStorage<boolean>(
    "pup_sound",
    true,
    storage,
    {getOnInit: true}
);

/** Unset until first use; then fixed, so his quirks stay his. */
export const UNSET_SEED = -1;

export const pupSeedAtom = atomWithStorage<number>(
    "pup_seed",
    UNSET_SEED,
    storage,
    {getOnInit: true}
);

/** His latest trail: the one he is on, or the one he came home from. */
export const pupTrailAtom = atomWithStorage<Trail | null>(
    "pup_trail",
    null,
    storage,
    {getOnInit: true}
);

/** His firsts with the person, each kept once and for good. */
export const pupFirstsAtom = atomWithStorage<Firsts>(
    "pup_firsts",
    {},
    storage,
    {getOnInit: true}
);

/** The end of the last trail the person has seen told: live, or in the opening. */
export const pupToldAtom = atomWithStorage<number>("pup_told", 0, storage, {
    getOnInit: true,
});

/** When the app last opened; 0 until the first opening is over. */
export const pupOpenedAtAtom = atomWithStorage<number>(
    "pup_opened_at",
    0,
    storage,
    {getOnInit: true}
);
