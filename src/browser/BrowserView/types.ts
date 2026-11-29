import type {Ref} from "react";
import type {StyleProp, ViewStyle} from "react-native";

/** Where the browser is, reported after every navigation. */
export type BrowserNavigation = {
    readonly url: string;
    readonly title: string;
    readonly canGoBack: boolean;
    readonly canGoForward: boolean;
};

/** Imperative controls, identical on every platform. */
export type BrowserViewHandle = {
    /** Runs a script against the current page; it replies via postMessage. */
    injectJavaScript: (script: string) => void;
    goBack: () => void;
    goForward: () => void;
    reload: () => void;
};

/**
 * The in-app browser. Native platforms render a real WebView; the web renders
 * pages fetched through /api/page in a sandboxed frame. Screens never know
 * which one they got.
 */
export type BrowserViewProps = {
    /** The page to open. Changing it navigates. */
    url: string;
    onNavigationChange: (navigation: BrowserNavigation) => void;
    onLoadStart: () => void;
    onLoadEnd: () => void;
    /** Messages posted by injected scripts (window.ReactNativeWebView.postMessage). */
    onMessage: (data: string) => void;
    style?: StyleProp<ViewStyle>;
    ref?: Ref<BrowserViewHandle>;
};
