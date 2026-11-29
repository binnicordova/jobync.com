import type {FirebaseApp} from "firebase/app";
import {
    initializeAppCheck,
    ReCaptchaEnterpriseProvider,
} from "firebase/app-check";
import {
    APP_CHECK_DEBUG_TOKEN,
    APP_CHECK_RECAPTCHA_SITE_KEY,
} from "@/constants/env";

declare global {
    // Read by the Firebase App Check SDK before initialization.
    var FIREBASE_APPCHECK_DEBUG_TOKEN: string | boolean | undefined;
}

/**
 * App Check on web: reCAPTCHA Enterprise. A debug token, when set, makes the
 * SDK skip reCAPTCHA (localhost, CI, judging builds).
 */
export const installAppCheck = (app: FirebaseApp) => {
    if (APP_CHECK_DEBUG_TOKEN) {
        globalThis.FIREBASE_APPCHECK_DEBUG_TOKEN = APP_CHECK_DEBUG_TOKEN;
    }
    if (!APP_CHECK_RECAPTCHA_SITE_KEY && !APP_CHECK_DEBUG_TOKEN) {
        console.warn(
            "[AppCheck] Set EXPO_PUBLIC_APP_CHECK_RECAPTCHA_SITE_KEY or a debug token; cloud AI calls will fail once App Check is enforced."
        );
        return;
    }
    initializeAppCheck(app, {
        isTokenAutoRefreshEnabled: true,
        provider: new ReCaptchaEnterpriseProvider(
            APP_CHECK_RECAPTCHA_SITE_KEY || "debug-only"
        ),
    });
};
