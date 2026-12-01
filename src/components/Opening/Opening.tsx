import {useEffect, useRef, useState} from "react";
import {Animated, Platform, Pressable, StyleSheet, Text} from "react-native";
import {type Beat, tallyAt} from "@/companion/domain/opening";
import {SPLASH} from "@/constants/splash";
import {LABEL} from "@/theme/colors";
import {SPACING} from "@/theme/spacing";
import {TYPE} from "@/theme/type";

const NATIVE = Platform.OS !== "web";
const FADE_MS = 220;

type Props = {
    active: boolean;
    beat: Beat | null;
    beatStartedAt: number | null;
    /** The middle of him at the launch spot, where the number sits under. */
    centerY: number;
    pupHeight: number;
    /** What the beats tell, in words, for anyone who can't see them. */
    label: string;
    onSkip: () => void;
};

/** The number a beat adds up, counting while the beat holds. */
const Count = ({
    beat,
    beatStartedAt,
}: Pick<Props, "beat" | "beatStartedAt">) => {
    const tally = beat?.tally;
    const [value, setValue] = useState(tally?.from ?? 0);
    useEffect(() => {
        if (!tally || beatStartedAt === null || !beat) return;
        let frame = 0;
        const tick = () => {
            const progress = (Date.now() - beatStartedAt) / (beat.ms * 0.7);
            setValue(tallyAt(tally, progress));
            if (progress < 1) frame = requestAnimationFrame(tick);
        };
        tick();
        return () => cancelAnimationFrame(frame);
    }, [tally, beat, beatStartedAt]);
    if (!tally) return null;
    return (
        <>
            <Text
                style={[TYPE.largeTitle, styles.center, {color: LABEL.primary}]}
            >
                {value}
            </Text>
            <Text
                style={[
                    TYPE.subheadline,
                    styles.center,
                    {color: LABEL.secondary},
                ]}
            >
                {tally.label}
            </Text>
        </>
    );
};

/**
 * The launch screen's white, kept over the den while Aroo plays the
 * opening at the spot the launch screen drew him. Under him, the number the
 * beat adds up. A tap anywhere skips it; when it's over the white fades as
 * he walks to his den, so the den appears around him.
 */
export const Opening = ({
    active,
    beat,
    beatStartedAt,
    centerY,
    pupHeight,
    label,
    onSkip,
}: Props) => {
    const opacity = useRef(new Animated.Value(1)).current;
    const [gone, setGone] = useState(false);

    useEffect(() => {
        if (active) return;
        const fade = Animated.timing(opacity, {
            toValue: 0,
            duration: FADE_MS,
            useNativeDriver: NATIVE,
        });
        fade.start(({finished}) => finished && setGone(true));
        return () => fade.stop();
    }, [active, opacity]);

    if (gone) return null;
    return (
        <Animated.View
            pointerEvents={active ? "auto" : "none"}
            style={[
                StyleSheet.absoluteFill,
                {backgroundColor: SPLASH.background, opacity},
            ]}
        >
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityHint="Skips to his den"
                onPress={onSkip}
                style={StyleSheet.absoluteFill}
            >
                <Animated.View
                    style={[
                        styles.caption,
                        {top: centerY + pupHeight / 2 + SPACING[6]},
                    ]}
                >
                    <Count
                        key={beat?.tally?.label ?? "none"}
                        beat={beat}
                        beatStartedAt={beatStartedAt}
                    />
                </Animated.View>
            </Pressable>
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    caption: {position: "absolute", left: 0, right: 0, alignItems: "center"},
    center: {textAlign: "center"},
});
