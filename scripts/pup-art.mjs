#!/usr/bin/env node
/*
  Aroo as a still image, drawn from the app's own rig so artwork never
  drifts from the pup people see: the parts come from
  src/components/Pup/pupParts.tsx, the colours from pupPalette.ts and the
  head's pivot and resting angle from pupTimelines.ts.

  Usage:
    node scripts/pup-art.mjs splash   → assets/splash.png (launch screen)
    node scripts/pup-art.mjs brand    → app icons, adaptive and themed layers,
                                        favicon, notification icon, store icon
                                        and the logo masters (assets/brand)
    node scripts/pup-art.mjs bay out.png → Aroo baying, for store art
    node scripts/pup-art.mjs feature "<line>" out.png → Play feature graphic
    node scripts/pup-art.mjs svg      → prints the resting pup as SVG

  The launch image is a transparent square SPLASH.imageWidth wide with him
  SPLASH.pupWidth wide in the middle (src/constants/splash.json), so the
  opening's first frame lands exactly on it.
*/
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const SPLASH = JSON.parse(read("src/constants/splash.json"));

/** PUP_PALETTE as plain colours. */
const palette = () => {
    const source = read("src/components/Pup/pupPalette.ts");
    const colours = {};
    for (const [, key, value] of source.matchAll(/(\w+):\s*"([^"]+)"/g)) {
        colours[key] = value;
    }
    // The scent shares the page's evidence yellow.
    const yellow = read("src/theme/colors.ts").match(
        /rgba\((\d+),\s*(\d+),\s*(\d+),\s*\$\{alpha\}\)/
    );
    colours.scent = `rgb(${yellow[1]}, ${yellow[2]}, ${yellow[3]})`;
    return colours;
};

const kebab = (name) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** Each memo'd part of pupParts.tsx, as SVG markup in the 124 × 80 box. */
const parts = () => {
    const C = palette();
    const source = read("src/components/Pup/pupParts.tsx");
    const outline = source.match(
        /const OUTLINE = \{stroke: C\.(\w+), strokeWidth: ([\d.]+)\}/
    );
    const drawn = {};
    const pattern =
        /export const (\w+) = memo\(\(\) => \(\s*<Part>([\s\S]*?)<\/Part>\s*\)\);/g;
    for (const [, name, body] of source.matchAll(pattern)) {
        drawn[name] = body
            .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
            .replace(
                /\{\.\.\.OUTLINE\}/g,
                `stroke="${C[outline[1]]}" stroke-width="${outline[2]}"`
            )
            .replace(/(\w+)=\{C\.(\w+)\}/g, (_, attr, key) => {
                if (!(key in C)) throw new Error(`No colour ${key}`);
                return `${kebab(attr)}="${C[key]}"`;
            })
            .replace(/(\w+)=\{(-?[\d.]+)\}/g, (_, a, v) => `${kebab(a)}="${v}"`)
            .replace(/(\w+)="/g, (_, a) => `${kebab(a)}="`)
            .replace(
                /<(\/?)(Path|Ellipse|Rect|Circle|G)\b/g,
                (_, s, t) => `<${s}${t.toLowerCase()}`
            )
            .replace(/\s+/g, " ")
            .trim();
    }
    return drawn;
};

/** The head's pivot and his resting head angle, from the timelines. */
const rig = () => {
    const source = read("src/components/Pup/pupTimelines.ts");
    const box = source.match(/PUP_BOX = \{width: (\d+), height: (\d+)\}/);
    const pivot = source.match(/head: at\((\d+), (\d+)\)/);
    const rest = source.match(/REST_MOTION: Motion = \{\s*head: (-?[\d.]+)/);
    return {
        width: Number(box[1]),
        height: Number(box[2]),
        head: {x: Number(pivot[1]), y: Number(pivot[2])},
        restHead: Number(rest[1]),
    };
};

/**
 * Aroo in the layer order Pup.tsx draws him. `head` turns his head, `jaw`
 * opens his mouth, and `props` adds head-borne parts such as "Arcs" (his
 * voice when he bays) or "Scent".
 */
export const drawPup = ({head: turn, jaw = 0, props = []} = {}) => {
    const p = parts();
    const r = rig();
    const angle = turn ?? r.restHead;
    const body = ["HindFar", "HindNear", "Tail", "Torso", "FrontNear"];
    const head = [
        "Skull",
        "Tongue",
        "Jaw",
        "Muzzle",
        "Flews",
        "Nose",
        "Eye",
        "Ear",
        ...props,
    ];
    for (const name of [...body, ...head]) {
        if (!p[name]) throw new Error(`pupParts.tsx has no ${name}`);
    }
    // The jaw swings about its hinge (pupTimelines PIVOTS.jaw).
    const drawn = head.map((name) =>
        name === "Jaw" && jaw
            ? `<g transform="rotate(${jaw} 88 42)">${p[name]}</g>`
            : p[name]
    );
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r.width} ${r.height}">
${body.map((name) => p[name]).join("\n")}
<g transform="rotate(${angle} ${r.head.x} ${r.head.y})">
${drawn.join("\n")}
</g>
</svg>`;
};

export const restingPup = () => drawPup();

const splash = async () => {
    const r = rig();
    const scale = 6; // xxxhdpi and @3x both fit under it
    const side = SPLASH.imageWidth * scale;
    const width = SPLASH.pupWidth * scale;
    const height = (width * r.height) / r.width;
    const pup = restingPup().replace(
        "<svg ",
        `<svg x="${(side - width) / 2}" y="${(side - height) / 2}" width="${width}" height="${height}" `
    );
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}" viewBox="0 0 ${side} ${side}">${pup}</svg>`;
    const out = path.join(root, "assets/splash.png");
    await sharp(Buffer.from(svg)).png().toFile(out);
    console.log(`wrote ${path.relative(root, out)} (${side}×${side})`);
};

/**
 * The mark: his head as the logo, reduced the way mascot marks are. Same
 * rig geometry, minus what turns to noise at icon size (the body, the
 * tongue, the top brow fold that sits above the skull), plus a plain neck.
 */
const NECK = "M73 31 C 64 42, 60 58, 58 98 L 97 98 C 93 72, 91 58, 95 45 Z";
const TOP_FOLD = / M82 18\.5 q4 -2 8 0/;

export const headMark = () => {
    const p = parts();
    const r = rig();
    const C = palette();
    const muzzle = p.Muzzle.replace(TOP_FOLD, "");
    const names = ["Skull", "Jaw", "Muzzle", "Flews", "Nose", "Eye", "Ear"];
    const drawn = names.map((name) => (name === "Muzzle" ? muzzle : p[name]));
    return `<path d="${NECK}" fill="${C.coat}"/><g transform="rotate(${r.restHead} ${r.head.x} ${r.head.y})">${drawn.join("")}</g>`;
};

/**
 * The same head as one colour, for themed, tinted and notification icons,
 * where colour is stripped: the ear stands apart by a gap, the eye is cut
 * out, so the long ear and the dropped lip still say "bloodhound".
 */
export const headSilhouette = (ink = "#ffffff") => {
    const p = parts();
    const r = rig();
    // Fill with one ink, and drop the strokes and inner details.
    const solid = (markup) =>
        markup
            .replace(/<path[^>]*fill="none"[^>]*\/>/g, "")
            .replace(
                / stroke="[^"]*"| stroke-width="[^"]*"| stroke-linecap="[^"]*"/g,
                ""
            )
            .replace(/fill="[^"]*"/g, `fill="${ink}"`);
    const muzzleShape = p.Muzzle.match(/<path[^>]*\/>/)[0];
    const ear = p.Ear.match(/d="([^"]+)"/)[1];
    const eye = p.Eye.match(/d="([^"]+)"/)[1];
    const turn = `rotate(${r.restHead} ${r.head.x} ${r.head.y})`;
    const head = ["Skull", "Jaw", "Flews", "Nose"]
        .map((n) => solid(p[n]))
        .join("");
    return `<defs><mask id="gap" maskUnits="userSpaceOnUse" x="0" y="-40" width="160" height="160">
<rect x="0" y="-40" width="160" height="160" fill="#fff"/>
<g transform="${turn}"><path d="${ear}" fill="#000" stroke="#000" stroke-width="3.2" stroke-linejoin="round"/><path d="${eye}" fill="#000" stroke="#000" stroke-width="0.6"/></g>
</mask></defs>
<g mask="url(#gap)"><path d="${NECK}" fill="${ink}"/><g transform="${turn}">${head}${solid(muzzleShape)}</g></g>
<g transform="${turn}"><path d="${ear}" fill="${ink}"/></g>`;
};

/** The square window on the rig's box that frames the head on the icon. */
const ICON_CROP = {x: 59, y: 9, side: 62};

/** The crop, widened so the head sits inside a centred fraction of it. */
const inset = (fraction) => {
    const side = ICON_CROP.side / fraction;
    const cx = ICON_CROP.x + ICON_CROP.side / 2;
    const cy = ICON_CROP.y + ICON_CROP.side / 2;
    return {x: cx - side / 2, y: cy - side / 2, side};
};

const square = (crop, body, size = 1024, field = null) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${crop.x} ${crop.y} ${crop.side} ${crop.side}">${
        field
            ? `<rect x="${crop.x}" y="${crop.y}" width="${crop.side}" height="${crop.side}" fill="${field}"/>`
            : ""
    }${body}</svg>`;

/**
 * "aroo", built from rings, a stem and an arc: a rounded, heavy lowercase
 * that matches his round shapes. Coordinates are for a 256-high lockup:
 * baseline 184, x-height 72 to 184, stroke 30, rounds overshoot by 2.
 */
const RING = {outer: 58, inner: 28};
const ring = (cx, cy) =>
    `M${cx - RING.outer} ${cy} a${RING.outer} ${RING.outer} 0 1 0 ${2 * RING.outer} 0 a${RING.outer} ${RING.outer} 0 1 0 ${-2 * RING.outer} 0 Z ` +
    `M${cx - RING.inner} ${cy} a${RING.inner} ${RING.inner} 0 1 1 ${2 * RING.inner} 0 a${RING.inner} ${RING.inner} 0 1 1 ${-2 * RING.inner} 0 Z`;
const point = (cx, cy, radius, degrees) => {
    const a = (degrees * Math.PI) / 180;
    return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)].map((n) =>
        Number(n.toFixed(2))
    );
};

export const wordmark = ({x = 0, ink} = {}) => {
    const C = palette();
    const fill = ink ?? C.nose;
    const cy = 128;
    const top = cy - 56;
    const base = cy + 56;
    let at = x;
    const shapes = [];
    // a: a ring with a stem flush to its right side.
    shapes.push(ring(at + RING.outer, cy));
    shapes.push(
        `M${at + 2 * RING.outer - 30} ${top + 6} H${at + 2 * RING.outer} V${base} H${at + 2 * RING.outer - 30} Z`
    );
    at += 2 * RING.outer + 16;
    // r: a stem and the top-left of a ring as its shoulder.
    shapes.push(`M${at} ${top + 4} H${at + 30} V${base} H${at} Z`);
    const rc = at + RING.outer;
    const [ox1, oy1] = point(rc, cy, RING.outer, 180);
    const [ox2, oy2] = point(rc, cy, RING.outer, 292);
    const [ix2, iy2] = point(rc, cy, RING.inner, 292);
    const [ix1, iy1] = point(rc, cy, RING.inner, 180);
    shapes.push(
        `M${ox1} ${oy1} A${RING.outer} ${RING.outer} 0 0 1 ${ox2} ${oy2} L${ix2} ${iy2} A${RING.inner} ${RING.inner} 0 0 0 ${ix1} ${iy1} Z`
    );
    at = ox2 + 10;
    // o, o: the two rounds, set a little tighter.
    shapes.push(ring(at + RING.outer, cy));
    at += 2 * RING.outer + 10;
    shapes.push(ring(at + RING.outer, cy));
    at += 2 * RING.outer;
    // One path per shape: rings cut their own counters (even-odd), and
    // stems laid over a ring add to it instead of punching through.
    return {
        markup: shapes
            .map(
                (d) =>
                    `<path fill="${fill}"${d.includes(" Z M") ? ' fill-rule="evenodd"' : ""} d="${d}"/>`
            )
            .join(""),
        right: at,
    };
};

/** Tile, then the wordmark: the horizontal lockup, 256 high. */
export const lockupSvg = () => {
    const C = palette();
    const tile = square(ICON_CROP, headMark(), 256, C.scent).replace(
        "<svg ",
        `<svg x="0" y="0" `
    );
    const clip = `<clipPath id="tile"><rect width="256" height="256" rx="58"/></clipPath>`;
    const word = wordmark({x: 304});
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(word.right)} 256" width="${Math.ceil(word.right)}" height="256"><title>Aroo</title><defs>${clip}</defs><g clip-path="url(#tile)">${tile}</g>${word.markup}</svg>`;
};

const write = async (file, svg, size) => {
    const out = path.join(root, file);
    fs.mkdirSync(path.dirname(out), {recursive: true});
    if (file.endsWith(".svg")) fs.writeFileSync(out, svg);
    else await sharp(Buffer.from(svg)).resize(size, size).png().toFile(out);
    console.log(`wrote ${file}`);
};

/** Every icon and logo file the app and the stores use. */
const brand = async () => {
    const C = palette();
    const mark = headMark();
    // iOS: light on the evidence yellow; dark on the system's own dark
    // ground (transparent); tinted as a grey silhouette the system colours.
    await write(
        "assets/icon.png",
        square(ICON_CROP, mark, 1024, C.scent),
        1024
    );
    await write("assets/icon-dark.png", square(ICON_CROP, mark), 1024);
    await write(
        "assets/icon-tinted.png",
        square(ICON_CROP, headSilhouette("#ffffff")),
        1024
    );
    // Android adaptive: 108 dp layers, 66 dp always visible; the head sits
    // inside the visible 61%, and the yellow comes from backgroundColor.
    await write("assets/adaptive-icon.png", square(inset(0.61), mark), 1024);
    await write(
        "assets/adaptive-monochrome.png",
        square(inset(0.61), headSilhouette("#ffffff")),
        1024
    );
    // The status bar's small icon: white on transparent, the head alone.
    await write(
        "assets/images/notification_icon.png",
        square(inset(0.86), headSilhouette("#ffffff")),
        96
    );
    // The web tab: the full icon, small.
    await write(
        "assets/favicon.png",
        square(ICON_CROP, mark, 1024, C.scent),
        64
    );
    // Store and press files.
    await write(
        "resources/app-icon_512x512.png",
        square(ICON_CROP, mark, 1024, C.scent),
        512
    );
    await write(
        "resources/app-icon.png",
        square(ICON_CROP, mark, 1024, C.scent),
        512
    );
    await write(
        "assets/brand/aroo-mark.svg",
        square(ICON_CROP, mark, 1024, C.scent)
    );
    await write(
        "assets/brand/aroo-mark-mono.svg",
        square(ICON_CROP, headSilhouette(C.nose))
    );
    const word = wordmark();
    await write(
        "assets/brand/aroo-wordmark.svg",
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(word.right)} 256" width="${Math.ceil(word.right)}" height="256"><title>Aroo</title>${word.markup}</svg>`
    );
    await write("assets/brand/aroo-lockup.svg", lockupSvg());
};

/** Aroo baying, as pupTimelines' bay pose draws him: for store art. */
const bay = async (file) => {
    // Head thrown back, his voice rises above the drawing box: room for it.
    const svg = drawPup({head: -40, jaw: 20, props: ["Arcs"]})
        .replace(/viewBox="[^"]*"/, 'viewBox="8 -20 124 100"')
        .replace("<svg ", '<svg width="1860" height="1500" ');
    await sharp(Buffer.from(svg)).png().toFile(file);
    console.log(`wrote ${file}`);
};

/**
 * Google Play's 1024 × 500 feature graphic: the evidence yellow, the
 * wordmark and one line on the left, Aroo baying on the right. Flat, like
 * the icon: no glow, no gradient.
 */
const feature = async (tagline, file) => {
    const C = palette();
    const word = wordmark({x: 0});
    const scale = 0.62;
    const pup = drawPup({head: -40, jaw: 20, props: ["Arcs"]})
        .replace(/viewBox="[^"]*"/, 'viewBox="8 -20 124 100"')
        .replace("<svg ", '<svg x="560" y="40" width="496" height="400" ');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500" viewBox="0 0 1024 500">
<rect width="1024" height="500" fill="${C.scent}"/>
<g transform="translate(64 104) scale(${scale})">${word.markup}</g>
<text x="68" y="318" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="38" font-weight="600" fill="${C.nose}">${tagline
        .split("\\n")
        .map((line, i) => `<tspan x="68" dy="${i ? 46 : 0}">${line}</tspan>`)
        .join("")}</text>
${pup}
</svg>`;
    await sharp(Buffer.from(svg))
        .flatten({background: C.scent})
        .png()
        .toFile(file);
    console.log(`wrote ${file}`);
};

const command = process.argv[2];
if (command === "splash") await splash();
else if (command === "feature") await feature(process.argv[3], process.argv[4]);
else if (command === "bay") await bay(process.argv[3] ?? "aroo-bay.png");
else if (command === "brand") await brand();
else if (command === "svg") console.log(restingPup());
else if (command) {
    console.error(`Unknown command ${command}`);
    process.exit(1);
}
