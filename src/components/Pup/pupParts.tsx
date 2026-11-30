import {memo, type ReactNode} from "react";
import {StyleSheet} from "react-native";
import Svg, {Circle, Ellipse, G, Path, Rect} from "react-native-svg";
import {PUP_PALETTE as C} from "./pupPalette";
import {PUP_BOX} from "./pupTimelines";

/**
 * The drawing, cut into the pieces that move. Every piece is drawn in the
 * same 124 × 80 box and fills its layer, so a joint's pivot is the same
 * point in every layer. Nothing here moves: Pup.tsx moves the layers.
 *
 * What makes him a bloodhound at 32 px: ears longer than his head, three
 * folds over the brow, small droopy eyes with the red haw showing, a heavy
 * dewlap and paws too big for him.
 */
const Part = ({children}: {children: ReactNode}) => (
    <Svg
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
        viewBox={`0 0 ${PUP_BOX.width} ${PUP_BOX.height}`}
    >
        {children}
    </Svg>
);

const OUTLINE = {stroke: C.outline, strokeWidth: 0.8} as const;

export const HindFar = memo(() => (
    <Part>
        <Path
            d="M30 56 L28 72"
            stroke={C.leg}
            strokeWidth={8}
            strokeLinecap="round"
        />
        <Ellipse cx={28} cy={73} rx={6} ry={3.2} fill={C.leg} {...OUTLINE} />
    </Part>
));

export const HindNear = memo(() => (
    <Part>
        <Path
            d="M38 57 L37 72"
            stroke={C.legFar}
            strokeWidth={8}
            strokeLinecap="round"
        />
        <Ellipse cx={37} cy={73} rx={6} ry={3.2} fill={C.legFar} {...OUTLINE} />
    </Part>
));

export const Tail = memo(() => (
    <Part>
        <Path
            d="M26 45 C 16 39, 12 29, 15 16"
            stroke={C.coat}
            strokeWidth={5}
            fill="none"
            strokeLinecap="round"
        />
    </Part>
));

export const Torso = memo(() => (
    <Part>
        <Path
            d="M58 57 L58 72"
            stroke={C.legFar}
            strokeWidth={8}
            strokeLinecap="round"
        />
        <Ellipse cx={60} cy={73} rx={7} ry={3.2} fill={C.legFar} />
        <Path
            d="M24 50 C 24 38, 40 34, 58 36 C 70 37, 76 44, 74 54 C 72 62, 60 64, 44 63 C 32 62, 24 58, 24 50 Z"
            fill={C.coat}
            {...OUTLINE}
        />
        <Path
            d="M30 42 C 40 36, 56 35, 66 40 C 58 42, 44 44, 30 46 Z"
            fill={C.saddle}
        />
        <Path d="M64 44 C 70 54, 80 56, 86 48 L 80 38 Z" fill={C.coatShade} />
    </Part>
));

export const Hackles = memo(() => (
    <Part>
        <Path
            d="M38 37 l2 -5 l2 5 l2 -5 l2 5 l2 -5 l2 5 l2 -5 l2 5"
            stroke={C.saddle}
            strokeWidth={1.4}
            fill="none"
        />
    </Part>
));

export const FrontNear = memo(() => (
    <Part>
        <Path
            d="M66 56 L66 72"
            stroke={C.leg}
            strokeWidth={8}
            strokeLinecap="round"
        />
        <Ellipse cx={68} cy={73} rx={7} ry={3.2} fill={C.leg} {...OUTLINE} />
    </Part>
));

export const Skull = memo(() => (
    <Part>
        <Ellipse cx={84} cy={32} rx={14} ry={12} fill={C.coat} {...OUTLINE} />
        <Path d="M89 41.5 L108 40.6 L107 44.5 L90 45 Z" fill={C.mouth} />
    </Part>
));

export const Tongue = memo(() => (
    <Part>
        <Path d="M97 43.5 q5 7 10 1.5 l-1 -2 Z" fill={C.tongue} />
    </Part>
));

export const Jaw = memo(() => (
    <Part>
        <Path
            d="M87 41.8 L108 40.8 C 108.5 45, 104 47.5, 98 47.5 C 93 47.5, 89 46.5, 86.5 44 Z"
            fill={C.coatShade}
        />
    </Part>
));

export const Muzzle = memo(() => (
    <Part>
        <Path
            d="M88 25 C 98 23, 108 25, 110 31 C 111 36, 110 39.5, 108 41 L 87 42.2 Z"
            fill={C.coat}
            {...OUTLINE}
        />
        <Path d="M97 27 C 104 26, 109 28, 111 32 L 100 34 Z" fill={C.liver} />
        {/* The three folds over the brow. */}
        <Path
            d="M80 22 q5 -3 10 0 M79 25.5 q6 -3 12 0 M82 18.5 q4 -2 8 0"
            stroke={C.saddle}
            strokeWidth={1.2}
            fill="none"
            strokeLinecap="round"
        />
    </Part>
));

export const Flews = memo(() => (
    <Part>
        <Path
            d="M95 41.2 C 98 50, 105 50.5, 108 43.5 L108 41 Z"
            fill={C.liver}
        />
    </Part>
));

export const Nose = memo(() => (
    <Part>
        <Ellipse cx={110} cy={31} rx={3.6} ry={3} fill={C.nose} />
    </Part>
));

export const Eye = memo(() => (
    <Part>
        <Path d="M86 29 q3 -2 6 0 q-3 3 -6 0z" fill={C.nose} />
        {/* The haw: the red under a droopy eye that gives the begging look for free. */}
        <Path
            d="M86.5 30.6 q2.7 2 5.5 0"
            stroke={C.haw}
            strokeWidth={1.2}
            fill="none"
        />
    </Part>
));

export const Ear = memo(() => (
    <Part>
        <Path
            d="M78 24 C 70 26, 68 40, 70 52 C 71 60, 78 62, 82 56 C 86 48, 86 34, 84 26 Z"
            fill={C.liver}
            {...OUTLINE}
        />
    </Part>
));

/** The question he carries in his mouth while he begs. */
export const Card = memo(() => (
    <Part>
        <Rect
            x={103}
            y={40}
            width={15}
            height={10}
            rx={1.5}
            fill={C.paper}
            stroke={C.ink}
            strokeWidth={0.8}
        />
        <Path
            d="M105.5 43.5 h9 M105.5 46.5 h6"
            stroke={C.ink}
            strokeWidth={0.8}
        />
    </Part>
));

/** His voice when he bays. He never speaks in words. */
export const Arcs = memo(() => (
    <Part>
        <G stroke={C.coat} fill="none" strokeWidth={1.8} strokeLinecap="round">
            <Path d="M115 20 q4 4 0 9" />
            <Path d="M119 15 q6 8 0 17" />
        </G>
    </Part>
));

/** The scent: the same yellow the page uses for the posting's own words. */
export const Scent = memo(() => (
    <Part>
        <G fill={C.scent}>
            <Circle cx={116} cy={35} r={1.7} />
            <Circle cx={119.5} cy={29} r={1.3} />
            <Circle cx={117} cy={23.5} r={1} />
        </G>
    </Part>
));

/** The filled application he drops at your feet. */
export const Envelope = memo(() => (
    <Part>
        <Rect
            x={92}
            y={62}
            width={19}
            height={12}
            rx={1.5}
            fill={C.paper}
            stroke={C.ink}
            strokeWidth={0.8}
        />
        <Path
            d="M92 62 l9.5 6.5 l9.5 -6.5"
            stroke={C.ink}
            strokeWidth={0.8}
            fill="none"
        />
    </Part>
));
