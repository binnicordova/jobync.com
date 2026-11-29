import WebViewBase, {
    type WebViewMessageEvent,
    type WebViewNavigation,
    type WebViewProps,
} from "react-native-webview";
import type {BrowserViewHandle, BrowserViewProps} from "./types";

// react-native-webview 14 types it as a FunctionComponent without a ref prop,
// but it still exposes these imperative methods through its forwarded ref.
const WebView = WebViewBase as unknown as React.ComponentType<
    WebViewProps & {ref?: React.Ref<BrowserViewHandle>}
>;

/** Keeps every link and window.open inside the in-app browser. */
const LINK_INTERCEPT_SCRIPT = `
(function () {
    function navigateInPlace(url) {
        try { window.location.assign(url); } catch (e) { window.location.href = url; }
    }
    function sameWindowLinks() {
        try {
            document.querySelectorAll('a[target="_blank"]').forEach(function (a) {
                a.setAttribute('target', '_self');
            });
        } catch (e) {}
    }
    sameWindowLinks();
    document.addEventListener('DOMContentLoaded', sameWindowLinks, false);
    document.addEventListener('click', function (event) {
        var element = event.target;
        while (element && element.tagName !== 'A') element = element.parentElement;
        if (element && element.href) {
            event.preventDefault();
            navigateInPlace(element.href);
        }
    }, true);
    window.open = function (url) {
        try { navigateInPlace(url); } catch (e) {}
        return null;
    };
})();
true;
`;

/** iOS and Android: the platform WebView. */
export const BrowserView = ({
    url,
    onNavigationChange,
    onLoadStart,
    onLoadEnd,
    onMessage,
    style,
    ref,
}: BrowserViewProps) => (
    <WebView
        ref={ref}
        source={{uri: url}}
        style={style}
        onNavigationStateChange={(state: WebViewNavigation) =>
            onNavigationChange({
                url: state.url,
                title: state.title,
                canGoBack: state.canGoBack,
                canGoForward: state.canGoForward,
            })
        }
        onLoadStart={onLoadStart}
        onLoadEnd={onLoadEnd}
        onMessage={(event: WebViewMessageEvent) =>
            onMessage(event.nativeEvent.data)
        }
        injectedJavaScriptBeforeContentLoaded={LINK_INTERCEPT_SCRIPT}
        originWhitelist={["*"]}
        onShouldStartLoadWithRequest={() => true}
        allowsBackForwardNavigationGestures
        sharedCookiesEnabled
        cacheEnabled
    />
);
