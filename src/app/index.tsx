import {useAtomValue, useSetAtom} from "jotai";
import {useEffect, useRef, useState} from "react";
import {
    ActivityIndicator,
    Alert,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import WebView, {
    type WebViewMessageEvent,
    type WebViewNavigation,
} from "react-native-webview";
import {Icon} from "@/components/Icon/Icon";
import {JobBottomSheet} from "@/components/JobBottomSheet/JobBottomSheet";
import {ResumeSetupSheet} from "@/components/ResumeSetupSheet/ResumeSetupSheet";
import {TouchableWrapper} from "@/components/TouchableWrapper/TouchableWrapper";
import type {CandidateProfile} from "@/models/user";
import {generateCandidateProfileWithDeepSeek} from "@/services/deepseek";
import {analyzeJobAtom, jobPhaseAtom} from "@/stores/jobAnalysisStore";
import {saveUserResumeDataAtom, userHasResumeProfileAtom} from "@/stores/user";
import {theme} from "@/theme/colors";
import {FONT_FAMILY} from "@/theme/fonts";
import {SHADOW} from "@/theme/shadow";
import {SPACING} from "@/theme/spacing";

// ─── Job URL detection ────────────────────────────────────────────────────────

const JOB_URL_PATTERNS = [
    /linkedin\.com\/jobs/,
    /indeed\.com\/(job|viewjob)/,
    /greenhouse\.io\/job/,
    /lever\.co\/.+\/[\w-]+/,
    /workday\.com\/.+\/job/,
    /jobs\.ashbyhq\.com/,
    /\/careers\//,
    /\/jobs\//,
    /\/job\//,
    /\/*\//,
];

const isJobUrl = (url: string): boolean =>
    JOB_URL_PATTERNS.some((p) => p.test(url));

const HOME_URL = "https://google.com";
const EXTRACTION_TIMEOUT_MS = 7000;

const buildExtractionScript = (requestId: number) => `
(() => {
    try {
        const removeUnwantedNodes = (root) => {
            const selectors = [
                'script',
                'style',
                'noscript',
                'svg',
                'img',
                'video',
                'audio',
                'header',
                'footer',
                'nav',
                'aside',
                '[aria-hidden="true"]',
            ];
            selectors.forEach((selector) => {
                root.querySelectorAll(selector).forEach((node) => node.remove());
            });
        };

        const collectFromContainer = (container) => {
            if (!container) return '';
            const clone = container.cloneNode(true);
            removeUnwantedNodes(clone);
            const text = Array.from(
                clone.querySelectorAll('h1, h2, h3, p, li, span')
            )
                .map((el) => (el.textContent || '').trim())
                .filter(Boolean)
                .join('\n');
            return text;
        };

        const candidates = [
            document.querySelector('article'),
            document.querySelector('main'),
            document.querySelector('[role="main"]'),
            document.querySelector('[class*="job" i]'),
            document.querySelector('[id*="job" i]'),
            document.body,
        ].filter(Boolean);

        let best = '';
        candidates.forEach((candidate) => {
            const text = collectFromContainer(candidate);
            if (text.length > best.length) best = text;
        });

        const normalized = best.replace(/\\s+/g, ' ').trim().slice(0, 45000);

        window.ReactNativeWebView.postMessage(
            JSON.stringify({
                type: 'JOB_CONTENT',
                requestId: ${requestId},
                url: window.location.href,
                content: normalized,
                extractedAt: new Date().toISOString(),
            })
        );
    } catch (error) {
        window.ReactNativeWebView.postMessage(
            JSON.stringify({
                type: 'JOB_CONTENT_ERROR',
                requestId: ${requestId},
                url: window.location.href,
                message: error instanceof Error ? error.message : 'Extraction failed',
            })
        );
    }
})();
true;
`;

const LINK_INTERCEPT_SCRIPT = `
(function() {
    function setTargets() {
        try {
            document.querySelectorAll('a[target="_blank"]').forEach(a => a.setAttribute('target','_self'));
        } catch (e) {}
    }

    // Run early and also after DOMContentLoaded
    try { setTargets(); } catch (e) {}
    document.addEventListener('DOMContentLoaded', setTargets, false);

    // Helper to navigate within the same WebView
    function navigateInPlace(url) {
        try {
            // Prefer assign so history behaves normally
            window.location.assign(url);
        } catch (e) {
            try { window.location.href = url; } catch (e) {}
        }
    }

    // Intercept clicks on anchors and redirect inside the same WebView
    document.addEventListener('click', function (e) {
        var el = e.target;
        while (el && el.tagName !== 'A') el = el.parentElement;
        if (el && el.href) {
            e.preventDefault();
            navigateInPlace(el.href);
        }
    }, true);

    // Override window.open to load in the same WebView
    window.open = function (url) {
        try { navigateInPlace(url); } catch (e) {}
        return null;
    };

    // Also override location.replace/assign to ensure same-window behavior
    try {
        var _assign = window.location.assign.bind(window.location);
        window.location.assign = function(u){ _assign(u); };
    } catch(e){}

})();
true;
`;

type JobContentMessage = {
    type: "JOB_CONTENT";
    requestId?: number;
    url?: string;
    content?: string;
};

type JobContentErrorMessage = {
    type: "JOB_CONTENT_ERROR";
    requestId?: number;
    url?: string;
    message?: string;
};

const HomeScreen = () => {
    const {accent, background, text, lightness} = theme();
    const insets = useSafeAreaInsets();

    const webViewRef = useRef<WebView>(null);
    const [navState, setNavState] = useState<WebViewNavigation | null>(null);
    const [webViewUrl, setWebViewUrl] = useState(HOME_URL);
    const [inputUrl, setInputUrl] = useState(HOME_URL);
    const [loading, setLoading] = useState(true);
    const [jobDetected, setJobDetected] = useState(false);
    const [isExtracting, setIsExtracting] = useState(false);
    const [resumeSetupVisible, setResumeSetupVisible] = useState(false);
    const [isPreparingProfile, setIsPreparingProfile] = useState(false);
    const [pendingAnalyzeRequest, setPendingAnalyzeRequest] = useState(false);
    const extractionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
        null
    );
    const extractionRequestIdRef = useRef(0);

    const phase = useAtomValue(jobPhaseAtom);
    const hasResumeProfile = useAtomValue(userHasResumeProfileAtom);
    const analyzeJob = useSetAtom(analyzeJobAtom);
    const saveUserResumeData = useSetAtom(saveUserResumeDataAtom);

    const currentUrl = navState?.url ?? HOME_URL;

    const clearExtractionTimeout = () => {
        if (!extractionTimerRef.current) return;
        clearTimeout(extractionTimerRef.current);
        extractionTimerRef.current = null;
    };

    useEffect(() => {
        return () => {
            if (!extractionTimerRef.current) return;
            clearTimeout(extractionTimerRef.current);
            extractionTimerRef.current = null;
        };
    }, []);

    const handleNavigationStateChange = (state: WebViewNavigation) => {
        setNavState(state);
        setJobDetected(isJobUrl(state.url));
        setInputUrl(state.url);
    };

    const handleUrlSubmit = () => {
        let targetUrl = inputUrl.trim();
        if (!targetUrl) return;

        if (
            !targetUrl.startsWith("http://") &&
            !targetUrl.startsWith("https://")
        ) {
            if (targetUrl.includes(".") && !targetUrl.includes(" ")) {
                targetUrl = `https://${targetUrl}`;
            } else {
                targetUrl = `https://www.google.com/search?q=${encodeURIComponent(
                    targetUrl
                )}`;
            }
        }

        setInputUrl(targetUrl);
        setWebViewUrl(targetUrl);
    };

    const runAnalyzeForCurrentPage = () => {
        if (isExtracting) return;

        extractionRequestIdRef.current += 1;
        const requestId = extractionRequestIdRef.current;

        setIsExtracting(true);
        clearExtractionTimeout();

        extractionTimerRef.current = setTimeout(() => {
            if (extractionRequestIdRef.current !== requestId) return;

            setIsExtracting(false);
            analyzeJob({url: currentUrl, extractedContent: ""});
        }, EXTRACTION_TIMEOUT_MS);

        webViewRef.current?.injectJavaScript(buildExtractionScript(requestId));
    };

    const savePastedResumeAndPrepareProfile = async (resumeText: string) => {
        if (isPreparingProfile) return;

        const extractedText = resumeText
            .replace(/\u00a0/g, " ")
            .replace(/\r/g, "\n")
            .replace(/[ \t]+/g, " ")
            .replace(/\n{3,}/g, "\n\n")
            .trim();
        console.log("Received pasted resume text", {
            resumeChars: extractedText.length,
        });
        if (extractedText.length < 80) {
            Alert.alert(
                "Paste more resume content",
                "Please paste enough content from your resume so we can build a better profile."
            );
            return;
        }

        setIsPreparingProfile(true);

        try {
            console.log("Preparing candidate profile from pasted resume", {
                resumeChars: extractedText.length,
            });

            const profile: CandidateProfile =
                await generateCandidateProfileWithDeepSeek(extractedText);

            console.log("Generated candidate profile", {
                source: "deepseek",
                email: profile.email,
                fullName: profile.fullName,
                coreSkillsCount: profile.coreSkills.length,
                experienceHighlightsCount: profile.experienceHighlights.length,
            });

            saveUserResumeData({
                resumeText: extractedText,
                profile,
                updatedAt: Date.now(),
            });

            setResumeSetupVisible(false);
            setIsPreparingProfile(false);

            if (pendingAnalyzeRequest) {
                setPendingAnalyzeRequest(false);
                runAnalyzeForCurrentPage();
            }
        } catch (error) {
            console.error("Resume preparation failed", error);
            const message =
                error instanceof Error
                    ? error.message
                    : "An unexpected error occurred while preparing your profile.";

            Alert.alert("Profile Preparation Failed", message);
            setIsPreparingProfile(false);
        }
    };

    const handleAnalyze = () => {
        if (!hasResumeProfile) {
            setPendingAnalyzeRequest(true);
            setResumeSetupVisible(true);
            return;
        }

        runAnalyzeForCurrentPage();
    };

    const handleWebViewMessage = (event: WebViewMessageEvent) => {
        try {
            const message = JSON.parse(event.nativeEvent.data) as
                | JobContentMessage
                | JobContentErrorMessage;

            if (
                typeof message.requestId !== "number" ||
                message.requestId !== extractionRequestIdRef.current
            ) {
                return;
            }

            if (message.type === "JOB_CONTENT") {
                clearExtractionTimeout();
                setIsExtracting(false);
                analyzeJob({
                    url: message.url ?? currentUrl,
                    extractedContent: message.content ?? "",
                });
                return;
            }

            if (message.type === "JOB_CONTENT_ERROR") {
                clearExtractionTimeout();
                setIsExtracting(false);
                analyzeJob({
                    url: message.url ?? currentUrl,
                    extractedContent: "",
                });
            }
        } catch {
            // Ignore unrelated webview messages. Timeout handles missing extraction replies.
        }
    };

    // Show FAB only when a job is detected and the sheet isn't open/analyzing
    const showFab = jobDetected && (phase === "idle" || phase === "detected");

    return (
        <View style={[screenStyles.root, {backgroundColor: background}]}>
            {/* ── Address bar ─────────────────────────────────────────── */}
            <View
                style={[
                    screenStyles.addressBar,
                    {
                        backgroundColor: background,
                        borderBottomColor: lightness,
                        paddingTop: insets.top + SPACING[2],
                    },
                ]}
            >
                <View
                    style={[
                        screenStyles.urlPill,
                        {backgroundColor: `${lightness}88`},
                    ]}
                >
                    <Icon name="lock-outline" size={12} color={`${text}88`} />
                    <TextInput
                        style={[screenStyles.urlInput, {color: `${text}aa`}]}
                        value={inputUrl}
                        onChangeText={setInputUrl}
                        onSubmitEditing={handleUrlSubmit}
                        autoCapitalize="none"
                        autoCorrect={false}
                        keyboardType="url"
                        returnKeyType="go"
                        selectTextOnFocus
                        numberOfLines={1}
                    />
                    {loading && (
                        <ActivityIndicator
                            size="small"
                            color={accent}
                            style={{marginLeft: SPACING[1]}}
                        />
                    )}
                </View>

                <View style={screenStyles.navButtons}>
                    <TouchableWrapper
                        onPress={() => webViewRef.current?.goBack()}
                        disabled={!navState?.canGoBack}
                        style={[
                            screenStyles.navBtn,
                            {opacity: navState?.canGoBack ? 1 : 0.35},
                        ]}
                    >
                        <Icon name="chevron-left" size={22} color={text} />
                    </TouchableWrapper>
                    <TouchableWrapper
                        onPress={() => webViewRef.current?.goForward()}
                        disabled={!navState?.canGoForward}
                        style={[
                            screenStyles.navBtn,
                            {opacity: navState?.canGoForward ? 1 : 0.35},
                        ]}
                    >
                        <Icon name="chevron-right" size={22} color={text} />
                    </TouchableWrapper>
                    <TouchableWrapper
                        onPress={() => webViewRef.current?.reload()}
                        style={screenStyles.navBtn}
                    >
                        <Icon name="refresh" size={20} color={text} />
                    </TouchableWrapper>
                </View>
            </View>

            {/* ── WebView ──────────────────────────────────────────────── */}
            <WebView
                ref={webViewRef}
                source={{uri: webViewUrl}}
                style={screenStyles.webview}
                onNavigationStateChange={handleNavigationStateChange}
                onLoadStart={() => setLoading(true)}
                onLoadEnd={() => setLoading(false)}
                onMessage={handleWebViewMessage}
                injectedJavaScriptBeforeContentLoaded={LINK_INTERCEPT_SCRIPT}
                originWhitelist={["*"]}
                onShouldStartLoadWithRequest={(_request: any) => {
                    return true;
                }}
                allowsBackForwardNavigationGestures
                sharedCookiesEnabled
                cacheEnabled
            />

            {/* ── Analyze Job FAB ──────────────────────────────────────── */}
            {showFab && (
                <TouchableOpacity
                    style={[
                        screenStyles.fab,
                        {
                            backgroundColor: accent,
                            bottom: insets.bottom + SPACING[5],
                            ...SHADOW.large,
                        },
                    ]}
                    onPress={handleAnalyze}
                    disabled={isExtracting}
                    activeOpacity={0.88}
                >
                    <Icon name="auto-fix" size={18} color="#ffffff" />
                    <Text style={screenStyles.fabText}>
                        {isExtracting ? "Extracting..." : "Analyze Job"}
                    </Text>
                </TouchableOpacity>
            )}

            {/* ── Bottom Sheet ─────────────────────────────────────────── */}
            <JobBottomSheet />
            <ResumeSetupSheet
                visible={resumeSetupVisible}
                isPreparing={isPreparingProfile}
                onSaveResumeText={savePastedResumeAndPrepareProfile}
            />
        </View>
    );
};

const screenStyles = StyleSheet.create({
    root: {
        flex: 1,
    },
    addressBar: {
        flexDirection: "row",
        alignItems: "flex-end",
        paddingBottom: SPACING[2],
        paddingHorizontal: SPACING[3],
        borderBottomWidth: 1,
        gap: SPACING[2],
    },
    urlPill: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: SPACING[3],
        paddingVertical: SPACING[1.5],
        borderRadius: 10,
        gap: SPACING[1],
    },
    urlInput: {
        flex: 1,
        fontSize: 12,
        fontFamily: FONT_FAMILY.LATO_REGULAR,
        padding: 0,
        margin: 0,
    },
    navButtons: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING[1],
    },
    navBtn: {
        padding: SPACING[1],
    },
    webview: {
        flex: 1,
    },
    fab: {
        position: "absolute",
        right: SPACING[5],
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: SPACING[3],
        paddingHorizontal: SPACING[4],
        borderRadius: 28,
        gap: SPACING[2],
    },
    fabText: {
        color: "#ffffff",
        fontSize: 14,
        fontFamily: FONT_FAMILY.LATO_BOLD,
    },
});

export default HomeScreen;
