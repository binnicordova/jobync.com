import {type ReactNode, useEffect, useRef} from "react";
import {Animated, Platform, StyleSheet} from "react-native";
import {type Placement, PUP_BASE} from "@/components/Den/stage";
import {pupWidth} from "./Pup";

const NATIVE = Platform.OS !== "web";
// Apple's spring for moving something into place: critically damped (no
// overshoot), 0.4 s response. stiffness = (2π / response)², damping = 2·√stiffness.
const RESPONSE = 0.4;
const STIFFNESS = ((2 * Math.PI) / RESPONSE) ** 2;
const SPRING = {
    stiffness: STIFFNESS,
    damping: 2 * Math.sqrt(STIFFNESS),
    mass: 1,
};

type Props = {
    placement: Placement;
    /** He is on a sheet above (a perch) or the screen is busy elsewhere. */
    away: boolean;
    children: ReactNode;
};

/**
 * The one Hubert on the home screen. He is drawn once at PUP_BASE and moved
 * and scaled between his places, so going from the den to the trail or a
 * page is him walking there, not a new drawing.
 */
export const PupStage = ({placement, away, children}: Props) => {
    const x = useRef(new Animated.Value(placement.x)).current;
    const y = useRef(new Animated.Value(placement.y)).current;
    const scale = useRef(new Animated.Value(placement.scale)).current;
    const opacity = useRef(new Animated.Value(away ? 0 : 1)).current;

    useEffect(() => {
        Animated.parallel(
            [
                [x, placement.x],
                [y, placement.y],
                [scale, placement.scale],
            ].map(([value, toValue]) =>
                Animated.spring(value as Animated.Value, {
                    toValue: toValue as number,
                    ...SPRING,
                    useNativeDriver: NATIVE,
                })
            )
        ).start();
    }, [placement.x, placement.y, placement.scale, x, y, scale]);

    useEffect(() => {
        Animated.timing(opacity, {
            toValue: away ? 0 : 1,
            duration: 160,
            useNativeDriver: NATIVE,
        }).start();
    }, [away, opacity]);

    return (
        <Animated.View
            pointerEvents={away ? "none" : "box-none"}
            style={[
                styles.stage,
                {
                    width: pupWidth(PUP_BASE),
                    height: PUP_BASE,
                    opacity,
                    transform: [{translateX: x}, {translateY: y}, {scale}],
                },
            ]}
        >
            {children}
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    stage: {
        position: "absolute",
        left: 0,
        top: 0,
        transformOrigin: "0% 0%",
    },
});
