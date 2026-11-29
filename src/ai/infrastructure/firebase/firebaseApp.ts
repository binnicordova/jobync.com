import {type FirebaseApp, getApps, initializeApp} from "firebase/app";
import {FIREBASE_CONFIG} from "@/constants/env";
import {AiError} from "../../domain/errors";
import {installAppCheck} from "./appCheck";

let app: FirebaseApp | null = null;

export const isFirebaseConfigured = () =>
    Boolean(
        FIREBASE_CONFIG.apiKey &&
            FIREBASE_CONFIG.projectId &&
            FIREBASE_CONFIG.appId
    );

/**
 * Lazily creates the Firebase app and installs App Check before any AI call,
 * because Firebase AI Logic rejects requests without an App Check token once
 * enforcement is on.
 */
export const getFirebaseApp = (): FirebaseApp => {
    if (app) return app;
    if (!isFirebaseConfigured()) {
        throw new AiError(
            "not-configured",
            "Firebase is not configured. Set the EXPO_PUBLIC_FIREBASE_* values in .env."
        );
    }
    app = getApps()[0] ?? initializeApp(FIREBASE_CONFIG);
    installAppCheck(app);
    return app;
};
