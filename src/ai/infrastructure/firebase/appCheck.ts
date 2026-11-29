import type {FirebaseApp} from "firebase/app";
import {CustomProvider, initializeAppCheck} from "firebase/app-check";
import {APP_CHECK_DEBUG_TOKEN, FIREBASE_CONFIG} from "@/constants/env";

/**
 * App Check on iOS and Android (Firebase JS SDK).
 *
 * The JS SDK's reCAPTCHA providers need a browser, so native builds exchange a
 * console-registered debug token through the App Check REST API. Firebase
 * accepts debug tokens for hackathon submissions. For production, replace this
 * with Play Integrity / App Attest from @react-native-firebase/app-check.
 */
const EXCHANGE_URL = () =>
    `https://firebaseappcheck.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/apps/${FIREBASE_CONFIG.appId}:exchangeDebugToken?key=${FIREBASE_CONFIG.apiKey}`;

const parseTtlMs = (ttl: unknown) => {
    const seconds =
        typeof ttl === "string"
            ? Number.parseFloat(ttl.replace("s", ""))
            : Number.NaN;
    return Number.isFinite(seconds) ? seconds * 1000 : 60 * 60 * 1000;
};

export const installAppCheck = (app: FirebaseApp) => {
    if (!APP_CHECK_DEBUG_TOKEN) {
        console.warn(
            "[AppCheck] No EXPO_PUBLIC_APP_CHECK_DEBUG_TOKEN set; cloud AI calls will fail once App Check is enforced."
        );
        return;
    }

    initializeAppCheck(app, {
        isTokenAutoRefreshEnabled: true,
        provider: new CustomProvider({
            getToken: async () => {
                const response = await fetch(EXCHANGE_URL(), {
                    method: "POST",
                    headers: {"Content-Type": "application/json"},
                    body: JSON.stringify({debugToken: APP_CHECK_DEBUG_TOKEN}),
                });
                if (!response.ok) {
                    throw new Error(
                        `App Check debug token exchange failed (${response.status})`
                    );
                }
                const body = (await response.json()) as {
                    token: string;
                    ttl?: string;
                };
                return {
                    token: body.token,
                    expireTimeMillis: Date.now() + parseTtlMs(body.ttl),
                };
            },
        }),
    });
};
