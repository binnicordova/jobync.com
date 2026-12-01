import splash from "./splash.json";

/**
 * The launch screen, shared with app.config.ts (which reads the JSON, since
 * the Expo config loader can't load TypeScript from src), so the first frame
 * the app draws is the one the launch screen showed: Aroo at rest, centred.
 *
 * - imageWidth: the launch image's side in points, a square holding him.
 * - pupWidth: his width inside that square. Android 12+ crops the launch
 *   image to a circle as wide as the square; at this width he fits whole.
 */
export const SPLASH: {
    readonly background: string;
    readonly imageWidth: number;
    readonly pupWidth: number;
} = splash;
