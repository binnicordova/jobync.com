/**
 * Firebase web-app config. These values identify the project and are safe in
 * a client bundle; access is protected by App Check, not by keeping them secret.
 */
export const FIREBASE_CONFIG = {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? "",
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? "",
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? "",
};

/**
 * The Android app (com.jobync) in the same Firebase project. Store builds use
 * it with Play Integrity, so they need no debug token.
 */
export const FIREBASE_ANDROID_APP_ID =
    process.env.EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID ?? "";

/** Cloud model for Firebase AI Logic (Gemini Developer API backend). */
export const FIREBASE_AI_CLOUD_MODEL =
    process.env.EXPO_PUBLIC_FIREBASE_AI_MODEL || "gemini-3.5-flash-lite";

/** reCAPTCHA Enterprise site key for App Check on web. */
export const APP_CHECK_RECAPTCHA_SITE_KEY =
    process.env.EXPO_PUBLIC_APP_CHECK_RECAPTCHA_SITE_KEY ?? "";

/**
 * App Check debug token, registered in the Firebase console. Development
 * builds only: never set it for a store build, where anyone could read it out
 * of the app. Android store builds use Play Integrity instead.
 */
export const APP_CHECK_DEBUG_TOKEN =
    process.env.EXPO_PUBLIC_APP_CHECK_DEBUG_TOKEN ?? "";
