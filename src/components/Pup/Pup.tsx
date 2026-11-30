import {type ReactNode, useEffect, useMemo, useRef, useState} from "react";
import {
    type AccessibilityActionEvent,
    Animated,
    Easing,
    PanResponder,
    Platform,
    type StyleProp,
    StyleSheet,
    View,
    type ViewStyle,
} from "react-native";
import {
    blinkGapMs,
    canFidget,
    canSettle,
    type Fidget,
    fidgetGapMs,
    fidgetLengthMs,
    isDoubleBlink,
    nextFidget,
    quirksOf,
    vitalsOf,
} from "@/companion/domain/alive";
import type {Pose} from "@/companion/domain/pose";
import {SETTLE_AFTER_MS} from "@/companion/domain/tuning";
import {useAppPresence} from "@/hooks/useAppPresence";
import * as Part from "./pupParts";
import {
    FIDGET_MOTION,
    type Motion,
    PANT_MOTION,
    PETTED_MOTION,
    PIVOTS,
    POSE_MOTION,
    PUP_BOX,
    REACTION_MOTION,
    SKIN_FOLLOW,
    SPRINGS,
    type Wag,
} from "./pupTimelines";

// react-native-web has no native animation driver; it warns and falls back.
const NATIVE = Platform.OS !== "web";
const TAP_SLOP = 6;
const LONG_PRESS_MS = 550;
const PETTED_AT = 0.3;

type Reaction = "tilt" | "bow" | null;
type ActiveFidget = {readonly kind: Fidget; readonly length: number} | null;

export type PupProps = {
    pose: Pose;
    /** What a screen reader says: the same facts the pose shows. */
    label: string;
    /** Height in points; width follows the drawing. */
    size?: number;
    /** Out of breath after a bay. */
    panting?: boolean;
    night?: boolean;
    /** Per-install seed: which ear hangs lower, how big he wags, his favourite habit. */
    seed?: number;
    /** Reduce Motion: poses without movement. */
    still?: boolean;
    onPress?: () => void;
    onLongPress?: () => void;
    longPressLabel?: string;
    style?: StyleProp<ViewStyle>;
    testID?: string;
};

/** How wide he is at a given height. */
export const pupWidth = (size: number) =>
    (size * PUP_BOX.width) / PUP_BOX.height;

type Node = Animated.Value | Animated.AnimatedInterpolation<number>;

// Every node here interpolates the same way; the union's overloads just don't say so.
const deg = (node: Node) =>
    (node as Animated.Value).interpolate({
        inputRange: [-360, 360],
        outputRange: ["-360deg", "360deg"],
    });

const Layer = ({
    pivot,
    transform,
    opacity,
    children,
}: {
    pivot?: string;
    transform?: Animated.WithAnimatedValue<ViewStyle["transform"]>;
    opacity?: Animated.Value;
    children: ReactNode;
}) => (
    <Animated.View
        pointerEvents="none"
        style={[
            StyleSheet.absoluteFill,
            {transformOrigin: pivot, transform, opacity},
        ]}
    >
        {children}
    </Animated.View>
);

const timing = (value: Animated.Value, toValue: number, duration: number) =>
    Animated.timing(value, {
        toValue,
        duration,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: NATIVE,
    });

const shakeOff = (value: Animated.Value) =>
    Animated.sequence(
        [11, -10, 8, -6, 4, -2, 0].map((angle) => timing(value, angle, 70))
    );

/** Pose, then the habit he's in, then what the person is doing to him. */
const resolveMotion = (
    pose: Pose,
    fidget: ActiveFidget,
    reaction: Reaction,
    petted: boolean,
    panting: boolean
): Motion => {
    let motion: Motion = POSE_MOTION[pose];
    if (panting && pose !== "bay") motion = {...motion, ...PANT_MOTION};
    if (fidget) {
        const {
            lid: _lid,
            wag: _wag,
            noseTwitch: _nose,
            scratch: _scratch,
            shake: _shake,
            earFlop: _flop,
            ...joints
        } = FIDGET_MOTION[fidget.kind];
        motion = {...motion, ...joints};
    }
    if (petted) motion = {...motion, ...PETTED_MOTION};
    if (reaction === "tilt") {
        motion = {...motion, head: motion.head + REACTION_MOTION.tilt.headBy};
    }
    if (reaction === "bow") {
        motion = {...motion, whole: REACTION_MOTION.bow.whole};
    }
    return motion;
};

/**
 * Hubert, drawn in layers that move like a body: the head snaps to where he
 * looks, the loose skin of his ears and flews swings after it and settles,
 * his chest breathes at the pace of what he's doing, he blinks at random,
 * and while resting he falls into small habits that never repeat in a row.
 * Stroke him and he leans in; tap him and he tilts his head. Everything stops
 * in the background and under Reduce Motion.
 */
export const Pup = ({
    pose,
    label,
    size = 56,
    panting = false,
    night = false,
    seed = 1,
    still = false,
    onPress,
    onLongPress,
    longPressLabel = "Turn sound on or off",
    style,
    testID,
}: PupProps) => {
    const active = useAppPresence();
    const running = active && !still;
    const quirks = useMemo(() => quirksOf(seed), [seed]);

    const [fidget, setFidget] = useState<ActiveFidget>(null);
    const [reaction, setReaction] = useState<Reaction>(null);
    const [petted, setPetted] = useState(false);
    const lastFidget = useRef<Fidget | null>(null);

    // With nothing new for a while he settles: breath and wag ease to still,
    // habits grow rare. Anything new wakes him. On a scent he never settles.
    const [settled, setSettled] = useState(false);
    const settledRef = useRef(settled);
    settledRef.current = settled;
    // biome-ignore lint/correctness/useExhaustiveDependencies: these are what wake him
    useEffect(() => {
        setSettled(false);
    }, [pose, petted, reaction, panting]);
    useEffect(() => {
        if (!running || settled || !canSettle(pose) || petted || reaction) {
            return;
        }
        const timer = setTimeout(() => setSettled(true), SETTLE_AFTER_MS);
        return () => clearTimeout(timer);
    }, [running, settled, pose, petted, reaction]);
    const lively = running && !settled;

    const v = useRef({
        whole: new Animated.Value(0),
        sink: new Animated.Value(0),
        body: new Animated.Value(0),
        breath: new Animated.Value(0),
        tailBase: new Animated.Value(0),
        tailWag: new Animated.Value(0),
        fleg: new Animated.Value(0),
        hind: new Animated.Value(0),
        head: new Animated.Value(POSE_MOTION[pose].head),
        headLag: new Animated.Value(POSE_MOTION[pose].head),
        flewsLag: new Animated.Value(POSE_MOTION[pose].head),
        shake: new Animated.Value(0),
        earFlop: new Animated.Value(0),
        jaw: new Animated.Value(0),
        tongue: new Animated.Value(0),
        nose: new Animated.Value(1),
        lid: new Animated.Value(1),
        gaze: new Animated.Value(0),
        card: new Animated.Value(0),
        arcs: new Animated.Value(0),
        scent: new Animated.Value(0),
        envelope: new Animated.Value(0),
        hackles: new Animated.Value(0),
    }).current;

    // Loose skin: how far the lagging springs trail the head, as an angle.
    const nodes = useMemo(() => {
        const unit = size / PUP_BOX.height;
        return {
            head: Animated.add(v.head, v.shake),
            ear: Animated.add(
                Animated.multiply(
                    Animated.subtract(v.headLag, v.head),
                    SKIN_FOLLOW.ear
                ),
                Animated.add(
                    Animated.multiply(v.shake, SKIN_FOLLOW.earOnShake),
                    Animated.add(v.earFlop, quirks.earRest)
                )
            ),
            flews: Animated.multiply(
                Animated.subtract(v.flewsLag, v.head),
                SKIN_FOLLOW.flews
            ),
            tail: Animated.add(v.tailBase, v.tailWag),
            breath: v.breath.interpolate({
                inputRange: [0, 1],
                outputRange: [1, 1.028],
            }),
            sink: Animated.multiply(v.sink, unit),
            gaze: Animated.multiply(v.gaze, 0.9 * unit),
            tongue: Animated.multiply(v.tongue, 3.5 * unit),
        };
    }, [v, size, quirks.earRest]);

    const motion = resolveMotion(pose, fidget, reaction, petted, panting);
    const habit = fidget ? FIDGET_MOTION[fidget.kind] : null;
    const vitals = vitalsOf(pose, {night, panting, petted});
    const wag: Wag = (reaction === "bow" ? REACTION_MOTION.bow.wag : null) ??
        (petted ? null : habit?.wag) ?? {
            degrees: vitals.tail.degrees,
            hz: vitals.tail.hz,
        };
    const wagDegrees = wag.degrees * quirks.wagScale;
    const lidTarget = Math.min(vitals.lidOpen, habit?.lid ?? 1);
    const noseTwitch = vitals.noseTwitch || Boolean(habit?.noseTwitch);
    const lidRef = useRef(lidTarget);
    lidRef.current = lidTarget;
    const nightRef = useRef(night);
    nightRef.current = night;

    // Joints move toward the pose: the head snaps, the skin trails it.
    const motionKey = JSON.stringify(motion);
    // biome-ignore lint/correctness/useExhaustiveDependencies: motionKey stands for motion
    useEffect(() => {
        const m = motion;
        const joints: [Animated.Value, number, keyof typeof SPRINGS][] = [
            [v.head, m.head, "head"],
            [v.headLag, m.head, "earLag"],
            [v.flewsLag, m.head, "flewsLag"],
            [v.body, m.body, "joint"],
            [v.fleg, m.fleg, "joint"],
            [v.tailBase, m.tail, "joint"],
            [v.jaw, m.jaw, "joint"],
            [v.tongue, m.tongue, "joint"],
            [v.sink, m.sink, "joint"],
            [v.whole, m.whole, "joint"],
            [v.gaze, m.gaze, "joint"],
        ];
        const props: [Animated.Value, number][] = [
            [v.card, m.card],
            [v.arcs, m.arcs],
            [v.scent, m.scent],
            [v.envelope, m.envelope],
            [v.hackles, m.hackles],
        ];
        if (!running) {
            for (const [value, to] of [...joints, ...props]) value.setValue(to);
            return;
        }
        const animation = Animated.parallel([
            ...joints.map(([value, toValue, spring]) =>
                Animated.spring(value, {
                    toValue,
                    ...SPRINGS[spring],
                    useNativeDriver: NATIVE,
                })
            ),
            ...props.map(([value, toValue]) => timing(value, toValue, 180)),
        ]);
        animation.start();
        return () => animation.stop();
    }, [motionKey, running, v]);

    // Breath: the pace of what he's doing.
    useEffect(() => {
        if (!lively) {
            if (running) timing(v.breath, 0, 600).start();
            else v.breath.setValue(0);
            return;
        }
        const half = 30_000 / vitals.breathsPerMinute;
        const loop = Animated.loop(
            Animated.sequence([
                timing(v.breath, 1, half),
                timing(v.breath, 0, half),
            ])
        );
        loop.start();
        return () => loop.stop();
    }, [vitals.breathsPerMinute, lively, running, v]);

    // The tail.
    useEffect(() => {
        if (!lively || wagDegrees === 0 || wag.hz === 0) {
            if (running) timing(v.tailWag, 0, 200).start();
            else v.tailWag.setValue(0);
            return;
        }
        const quarter = 250 / wag.hz;
        const loop = Animated.loop(
            Animated.sequence([
                timing(v.tailWag, wagDegrees, quarter),
                timing(v.tailWag, -wagDegrees, quarter * 2),
                timing(v.tailWag, 0, quarter),
            ])
        );
        loop.start();
        return () => loop.stop();
    }, [wagDegrees, wag.hz, lively, running, v]);

    // The nose quivers on a scent.
    useEffect(() => {
        if (!lively || !noseTwitch) {
            v.nose.setValue(1);
            return;
        }
        const loop = Animated.loop(
            Animated.sequence([timing(v.nose, 1.16, 70), timing(v.nose, 1, 70)])
        );
        loop.start();
        return () => loop.stop();
    }, [noseTwitch, lively, v]);

    // A hind leg at an itch.
    const scratching = running && Boolean(habit?.scratch);
    useEffect(() => {
        if (!scratching) {
            v.hind.setValue(0);
            return;
        }
        const loop = Animated.loop(
            Animated.sequence([timing(v.hind, 16, 40), timing(v.hind, -16, 40)])
        );
        loop.start();
        return () => loop.stop();
    }, [scratching, v]);

    // Lids follow the mood; blinks come at random, sometimes twice.
    useEffect(() => {
        if (!running) {
            v.lid.setValue(lidTarget);
            return;
        }
        timing(v.lid, lidTarget, 220).start();
    }, [lidTarget, running, v]);

    useEffect(() => {
        if (!running) return;
        const timers: ReturnType<typeof setTimeout>[] = [];
        const blink = () =>
            Animated.sequence([
                timing(v.lid, 0.06, 70),
                timing(v.lid, lidRef.current, 110),
            ]).start();
        const schedule = () => {
            timers.push(
                setTimeout(
                    () => {
                        blink();
                        if (isDoubleBlink(Math.random)) {
                            timers.push(setTimeout(blink, 230));
                        }
                        schedule();
                    },
                    blinkGapMs(
                        Math.random,
                        nightRef.current,
                        settledRef.current
                    )
                )
            );
        };
        schedule();
        return () => {
            for (const timer of timers) clearTimeout(timer);
        };
    }, [running, v]);

    // He shakes it off: after a failure, or as a habit.
    const shaking = pose === "shake" || fidget?.kind === "shake-off";
    useEffect(() => {
        if (!running || !shaking) return;
        shakeOff(v.shake).start();
    }, [shaking, running, v]);

    // An ear flopped over his eye, then shaken back.
    useEffect(() => {
        if (!running || fidget?.kind !== "ear-flop") return;
        const animation = Animated.sequence([
            timing(v.earFlop, -118, 300),
            Animated.delay(fidget.length * 0.45),
            Animated.parallel([timing(v.earFlop, 0, 260), shakeOff(v.shake)]),
        ]);
        animation.start();
        return () => {
            animation.stop();
            v.earFlop.setValue(0);
        };
    }, [fidget, running, v]);

    // Habits, only while resting: on a scent nothing distracts him.
    const mayFidget =
        running && canFidget(pose) && !petted && reaction === null;
    useEffect(() => {
        if (!mayFidget) {
            setFidget(null);
            return;
        }
        if (fidget) {
            const timer = setTimeout(() => {
                lastFidget.current = fidget.kind;
                setFidget(null);
            }, fidget.length);
            return () => clearTimeout(timer);
        }
        const timer = setTimeout(
            () => {
                const kind = nextFidget(Math.random, {
                    last: lastFidget.current,
                    night,
                    favourite: quirks.favourite,
                });
                setFidget({kind, length: fidgetLengthMs(Math.random, kind)});
            },
            fidgetGapMs(Math.random, night, settled)
        );
        return () => clearTimeout(timer);
    }, [mayFidget, fidget, night, settled, quirks.favourite]);

    useEffect(() => {
        if (!reaction) return;
        const timer = setTimeout(
            () => setReaction(null),
            reaction === "bow" ? 1100 : 900
        );
        return () => clearTimeout(timer);
    }, [reaction]);

    // Touch: a tap tilts his head (three quick ones get a play bow) and does
    // what his pose is about; a stroke is petting; a long press is the sound.
    const onPressRef = useRef(onPress);
    onPressRef.current = onPress;
    const onLongPressRef = useRef(onLongPress);
    onLongPressRef.current = onLongPress;
    const taps = useRef<number[]>([]);
    const tapRef = useRef(() => {});
    tapRef.current = () => {
        const now = Date.now();
        taps.current = [...taps.current.filter((t) => now - t < 1200), now];
        if (taps.current.length >= 3) {
            taps.current = [];
            setReaction("bow");
        } else {
            setReaction("tilt");
        }
        onPressRef.current?.();
    };

    const petLevel = useRef(0);
    const decay = useRef<ReturnType<typeof setInterval> | null>(null);
    const petBy = (distance: number) => {
        petLevel.current = Math.min(1, petLevel.current + distance * 0.012);
        if (petLevel.current > PETTED_AT) setPetted(true);
        if (decay.current) return;
        decay.current = setInterval(() => {
            petLevel.current = Math.max(0, petLevel.current - 0.06);
            if (petLevel.current <= PETTED_AT) setPetted(false);
            if (petLevel.current === 0 && decay.current) {
                clearInterval(decay.current);
                decay.current = null;
            }
        }, 100);
    };
    const petByRef = useRef(petBy);
    petByRef.current = petBy;
    useEffect(
        () => () => {
            if (decay.current) clearInterval(decay.current);
        },
        []
    );

    const responder = useMemo(() => {
        const gesture = {
            moved: 0,
            x: 0,
            y: 0,
            long: false,
            timer: null as ReturnType<typeof setTimeout> | null,
        };
        const clear = () => {
            if (gesture.timer) clearTimeout(gesture.timer);
            gesture.timer = null;
        };
        return PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onMoveShouldSetPanResponder: () => true,
            onPanResponderGrant: (event) => {
                gesture.moved = 0;
                gesture.long = false;
                gesture.x = event.nativeEvent.pageX;
                gesture.y = event.nativeEvent.pageY;
                gesture.timer = setTimeout(() => {
                    if (gesture.moved < TAP_SLOP && onLongPressRef.current) {
                        gesture.long = true;
                        onLongPressRef.current();
                    }
                }, LONG_PRESS_MS);
            },
            onPanResponderMove: (event, state) => {
                const {pageX, pageY} = event.nativeEvent;
                petByRef.current(
                    Math.hypot(pageX - gesture.x, pageY - gesture.y)
                );
                gesture.x = pageX;
                gesture.y = pageY;
                gesture.moved = Math.max(
                    gesture.moved,
                    Math.hypot(state.dx, state.dy)
                );
            },
            onPanResponderRelease: () => {
                clear();
                if (!gesture.long && gesture.moved < TAP_SLOP) tapRef.current();
            },
            onPanResponderTerminate: clear,
        });
    }, []);

    const onAccessibilityAction = (event: AccessibilityActionEvent) => {
        if (event.nativeEvent.actionName === "longpress") onLongPress?.();
        else tapRef.current();
    };

    const width = pupWidth(size);
    const rotate = (node: Node) => [{rotate: deg(node)}];

    return (
        <View
            accessible
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityActions={[
                {name: "activate"},
                ...(onLongPress
                    ? [{name: "longpress", label: longPressLabel}]
                    : []),
            ]}
            onAccessibilityAction={onAccessibilityAction}
            testID={testID}
            style={[{width, height: size}, style]}
            {...responder.panHandlers}
        >
            <Animated.View
                pointerEvents="none"
                style={[
                    StyleSheet.absoluteFill,
                    {transform: [{translateY: nodes.sink}]},
                ]}
            >
                <Layer pivot={PIVOTS.whole} transform={rotate(v.whole)}>
                    <Part.HindFar />
                    <Layer pivot={PIVOTS.hind} transform={rotate(v.hind)}>
                        <Part.HindNear />
                    </Layer>
                    <Layer pivot={PIVOTS.body} transform={rotate(v.body)}>
                        <Layer
                            pivot={PIVOTS.breath}
                            transform={[{scaleY: nodes.breath}]}
                        >
                            <Layer
                                pivot={PIVOTS.tail}
                                transform={rotate(nodes.tail)}
                            >
                                <Part.Tail />
                            </Layer>
                            <Part.Torso />
                            <Layer opacity={v.hackles}>
                                <Part.Hackles />
                            </Layer>
                            <Layer
                                pivot={PIVOTS.fleg}
                                transform={rotate(v.fleg)}
                            >
                                <Part.FrontNear />
                            </Layer>
                        </Layer>
                        <Layer
                            pivot={PIVOTS.head}
                            transform={rotate(nodes.head)}
                        >
                            <Part.Skull />
                            <Layer transform={[{translateY: nodes.tongue}]}>
                                <Part.Tongue />
                            </Layer>
                            <Layer pivot={PIVOTS.jaw} transform={rotate(v.jaw)}>
                                <Part.Jaw />
                            </Layer>
                            <Part.Muzzle />
                            <Layer
                                pivot={PIVOTS.flews}
                                transform={rotate(nodes.flews)}
                            >
                                <Part.Flews />
                            </Layer>
                            <Layer
                                pivot={PIVOTS.nose}
                                transform={[{scale: v.nose}]}
                            >
                                <Part.Nose />
                            </Layer>
                            <Layer
                                pivot={PIVOTS.eye}
                                transform={[
                                    {translateX: nodes.gaze},
                                    {scaleY: v.lid},
                                ]}
                            >
                                <Part.Eye />
                            </Layer>
                            <Layer
                                pivot={PIVOTS.ear}
                                transform={rotate(nodes.ear)}
                            >
                                <Part.Ear />
                            </Layer>
                            <Layer opacity={v.card}>
                                <Part.Card />
                            </Layer>
                            <Layer opacity={v.arcs}>
                                <Part.Arcs />
                            </Layer>
                            <Layer opacity={v.scent}>
                                <Part.Scent />
                            </Layer>
                        </Layer>
                    </Layer>
                    <Layer opacity={v.envelope}>
                        <Part.Envelope />
                    </Layer>
                </Layer>
            </Animated.View>
        </View>
    );
};
