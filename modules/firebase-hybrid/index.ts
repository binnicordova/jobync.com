import {requireOptionalNativeModule} from "expo";

export type FirebaseHybridStatus =
    | "available"
    | "downloading"
    | "downloadable"
    | "unavailable";

export type FirebaseHybridConfig = {
    apiKey: string;
    projectId: string;
    /** The web app, used with a development debug token. */
    appId: string;
    /** The Android app; store builds attest it through Play Integrity. */
    androidAppId: string;
    appCheckDebugToken: string;
};

export type FirebaseHybridRequest = {
    prompt: string;
    cloudModel: string;
    onDeviceOnly: boolean;
    /** Gemini in the cloud only, with this module's App Check token. */
    cloudOnly?: boolean;
    maxOutputTokens?: number;
    temperature?: number;
    jsonOutput?: boolean;
};

export type FirebaseHybridReply = {
    text: string;
    source: "on-device" | "cloud";
};

type FirebaseHybridNativeModule = {
    configure(options: FirebaseHybridConfig): Promise<void>;
    status(): Promise<FirebaseHybridStatus>;
    generate(options: FirebaseHybridRequest): Promise<FirebaseHybridReply>;
};

/** Null in Expo Go, on iOS and on web, where the native module isn't built. */
export const FirebaseHybrid =
    requireOptionalNativeModule<FirebaseHybridNativeModule>("FirebaseHybrid");
