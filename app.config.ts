import type {ExpoConfig} from "@expo/config-types";

const EAS_OWNER = process.env.EAS_OWNER; // by https://www.binnicordova.com
const EAS_SLUG = "jobync";
const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID;

const VERSION = "0.0.7";

const APP_VARIANTS = {
    development: {
        identifier: "com.jobync.dev",
        name: "JoBync (Dev)",
        scheme: "dev.jobync.com",
    },
    preview: {
        identifier: "com.jobync.preview",
        name: "JoBync (Preview)",
        scheme: "preview.jobync.com",
    },
    production: {
        identifier: "com.jobync",
        name: "JoBync",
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
        supportsTablet: true,
        bundleIdentifier: getUniqueIdentifier(),
        infoPlist: {
            ITSAppUsesNonExemptEncryption: false,
        },
    },
    android: {
        adaptiveIcon: {
            foregroundImage: "./assets/adaptive-icon.png",
            backgroundColor: "#FFFFFF",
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
                color: "#ffffff",
                defaultChannel: "default",
                sounds: ["./assets/sounds/notification_sound.wav"],
                enableBackgroundRemoteNotifications: true,
            },
        ],
        [
            "expo-splash-screen",
            {
                image: "./assets/splash.png",
                resizeMode: "contain",
                backgroundColor: "#ffffff",
            },
        ],
        "expo-updates",
        "expo-sharing",
        "expo-status-bar",
        [
            "expo-build-properties",
            {
                // firebase-ai-ondevice (Gemini Nano via ML Kit) needs Android 8.0+.
                android: {minSdkVersion: 26},
            },
        ],
    ],
});
