import type {ExpoConfig} from "@expo/config-types";
import SPLASH from "./src/constants/splash.json";

const EAS_OWNER = process.env.EAS_OWNER; // by https://www.binnicordova.com
const EAS_SLUG = "jobync";
const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID;

const VERSION = "0.1.0";

const APP_VARIANTS = {
    development: {
        identifier: "com.jobync.dev",
        name: "Aroo (Dev)",
        scheme: "dev.jobync.com",
    },
    preview: {
        identifier: "com.jobync.preview",
        name: "Aroo (Preview)",
        scheme: "preview.jobync.com",
    },
    production: {
        identifier: "com.jobync",
        name: "Aroo",
        scheme: "jobync.com",
    },
};

const getAppVariant = () => {
    if (process.env.APP_VARIANT === "development")
        return APP_VARIANTS.development;
    if (process.env.APP_VARIANT === "preview") return APP_VARIANTS.preview;
    return APP_VARIANTS.production;
};

const getUniqueIdentifier = () => getAppVariant().identifier;
const getAppName = () => getAppVariant().name;
const getScheme = () => getAppVariant().scheme;

export default ({config}: {config: ExpoConfig}): ExpoConfig => ({
    ...config,
    name: getAppName(),
    scheme: getScheme(),
    slug: EAS_SLUG,
    version: VERSION,
    orientation: "default",
    icon: "./assets/icon.png",
    updates: {
        url: `https://u.expo.dev/${EAS_PROJECT_ID}`,
        fallbackToCacheTimeout: 0,
        enabled: true,
        checkAutomatically: "ON_LOAD",
    },
    assetBundlePatterns: ["**/*"],
    ios: {
        // Light on the evidence yellow; dark on the system's own dark ground;
        // tinted as one-colour silhouette (node scripts/pup-art.mjs brand).
        icon: {
            light: "./assets/icon.png",
            dark: "./assets/icon-dark.png",
            tinted: "./assets/icon-tinted.png",
        },
        supportsTablet: true,
        bundleIdentifier: getUniqueIdentifier(),
        infoPlist: {
            ITSAppUsesNonExemptEncryption: false,
        },
    },
    android: {
        adaptiveIcon: {
            foregroundImage: "./assets/adaptive-icon.png",
            // Themed icons (Android 13+): the ear stands apart by a gap.
            monochromeImage: "./assets/adaptive-monochrome.png",
            // The evidence yellow (src/theme/colors.ts).
            backgroundColor: "#FFC400",
        },
        package: getUniqueIdentifier(),
    },
    web: {
        favicon: "./assets/favicon.png",
        bundler: "metro",
        // Server output runs /api/page, the engine of the web in-app browser.
        output: "server",
    },
    extra: {
        router: {
            root: "src/app",
        },
        eas: {
            projectId: EAS_PROJECT_ID,
        },
    },
    owner: EAS_OWNER,
    runtimeVersion: VERSION,
    // The app has one light palette: native alerts and bars match it.
    userInterfaceStyle: "light",
    plugins: [
        [
            "expo-router",
            {
                root: "src/app",
                // /api/page powers the web version of the in-app browser.
                apiRoutes: true,
            },
        ],
        [
            "expo-notifications",
            {
                icon: "./assets/images/notification_icon.png",
                // His ear's liver brown, the app's tint.
                color: "#7a3a1f",
                defaultChannel: "default",
                sounds: ["./assets/sounds/notification_sound.wav"],
                enableBackgroundRemoteNotifications: true,
            },
        ],
        [
            "expo-splash-screen",
            {
                // Aroo at rest, drawn from the app's own rig: the opening
                // starts from this exact frame (src/constants/splash.ts).
                image: "./assets/splash.png",
                imageWidth: SPLASH.imageWidth,
                resizeMode: "contain",
                backgroundColor: SPLASH.background,
            },
        ],
        "expo-updates",
        "expo-sharing",
        "expo-status-bar",
        [
            "expo-build-properties",
            {
                // firebase-ai-ondevice (Gemini Nano via ML Kit) needs Android 8.0+.
                android: {
                    minSdkVersion: 26,
                    // pdfbox-android (resume import) can decode JPEG 2000
                    // through an optional library the app doesn't ship;
                    // without this R8 stops the release build.
                    extraProguardRules: "-dontwarn com.gemalto.jp2.**",
                },
            },
        ],
    ],
});
