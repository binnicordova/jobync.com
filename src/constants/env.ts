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

/** Cloud model for Firebase AI Logic (Gemini Developer API backend). */
export const FIREBASE_AI_CLOUD_MODEL =
    process.env.EXPO_PUBLIC_FIREBASE_AI_MODEL || "gemini-3.5-flash-lite";

/** reCAPTCHA Enterprise site key for App Check on web. */
export const APP_CHECK_RECAPTCHA_SITE_KEY =
    process.env.EXPO_PUBLIC_APP_CHECK_RECAPTCHA_SITE_KEY ?? "";

/**
 * App Check debug token, registered in the Firebase console. Development and
 * hackathon builds only; production native builds should use Play Integrity
 * and App Attest through @react-native-firebase/app-check.
 */
export const APP_CHECK_DEBUG_TOKEN =
    process.env.EXPO_PUBLIC_APP_CHECK_DEBUG_TOKEN ?? "";
