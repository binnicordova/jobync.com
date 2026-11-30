import {useAtomValue} from "jotai";
import {StyleSheet, View} from "react-native";
import {isNight} from "@/companion/domain/alive";
import type {Pose} from "@/companion/domain/pose";
import {useReducedMotion} from "@/hooks/useReducedMotion";
import {pupSeedAtom, UNSET_SEED} from "@/stores/companionStore";
import {Pup} from "./Pup";

type Props = {
    pose: Pose;
    label: string;
    size?: number;
};

/**
 * Hubert sitting on the top edge of a sheet, so whatever the sheet asks or
 * tells comes with him: he begs over the questions, points over a good fit.
 * The home screen hides its own Hubert while a perched one is up.
 */
const PERCH = 84;

/** How far he stands above the sheet's edge: room the sheet keeps clear for him. */
export const perchRoom = (size = PERCH) => size * 0.84;

export const PupPerch = ({pose, label, size = PERCH}: Props) => {
    const seed = useAtomValue(pupSeedAtom);
    const still = useReducedMotion();
    return (
        <View
            pointerEvents="none"
            style={[styles.perch, {top: -perchRoom(size)}]}
        >
            <Pup
                pose={pose}
                label={label}
                size={size}
                seed={seed === UNSET_SEED ? 1 : seed}
                still={still}
                night={isNight(new Date())}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    perch: {position: "absolute", left: 0, right: 0, alignItems: "center"},
});
