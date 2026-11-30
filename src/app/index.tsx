import {useAtomValue} from "jotai";
import {useEffect, useRef, useState} from "react";
import {ActivityIndicator, StyleSheet, TextInput, View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {hybridInference} from "@/ai";
import {BrowserView} from "@/browser/BrowserView/BrowserView";
import type {
    BrowserNavigation,
    BrowserViewHandle,
} from "@/browser/BrowserView/types";
import {buildExtractionScript} from "@/browser/jobExtractionScript";
import {isJobPostingUrl, toNavigableUrl} from "@/browser/jobPage";
import {SEARCH_ENGINE} from "@/browser/searchEngine";
import {AnalyzeJobButton} from "@/components/AnalyzeJobButton/AnalyzeJobButton";
import {AnswerOnceSheet} from "@/components/AnswerOnceSheet/AnswerOnceSheet";
import {AutopilotPanel} from "@/components/AutopilotPanel/AutopilotPanel";
import {Icon} from "@/components/Icon/Icon";
import {JobBottomSheet} from "@/components/JobBottomSheet/JobBottomSheet";
import {ResumeSetupSheet} from "@/components/ResumeSetupSheet/ResumeSetupSheet";
import {SetupAnswersSheet} from "@/components/SetupAnswersSheet/SetupAnswersSheet";
import {TouchableWrapper} from "@/components/TouchableWrapper/TouchableWrapper";
import {useAnalyzeJob} from "@/hooks/useAnalyzeJob";
import {AUTO_RUN_INTERVAL_MS, useAutopilot} from "@/hooks/useAutopilot";
import {useAutoTriage} from "@/hooks/useAutoTriage";
import {useResumeProfileGate} from "@/hooks/useResumeProfileGate";
import {lastAutopilotRunAtom} from "@/stores/autopilotStore";
import {jobPhaseAtom} from "@/stores/jobAnalysisStore";
import {userHasResumeProfileAtom} from "@/stores/user";
import {theme} from "@/theme/colors";
import {FONT_FAMILY} from "@/theme/fonts";
import {SPACING} from "@/theme/spacing";

const HOME_URL: string = SEARCH_ENGINE.home;
const EXTRACTION_TIMEOUT_MS = 7000;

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

    const browserRef = useRef<BrowserViewHandle>(null);
    const [navState, setNavState] = useState<BrowserNavigation | null>(null);
    const [pageUrl, setPageUrl] = useState(HOME_URL);
    const [inputUrl, setInputUrl] = useState(HOME_URL);
    const [loading, setLoading] = useState(true);
    const [jobDetected, setJobDetected] = useState(false);
    const [isExtracting, setIsExtracting] = useState(false);
    const extractionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
        null
    );
    const extractionRequestIdRef = useRef(0);
    /** Why each page read was started: a tap, or automatic triage. */
    const extractionPurposeRef = useRef(new Map<number, "manual" | "auto">());

    const phase = useAtomValue(jobPhaseAtom);
    const analyzeJob = useAnalyzeJob();
    const {requireProfile, sheetProps: resumeSheetProps} =
        useResumeProfileGate();
    const autoTriage = useAutoTriage();

    // The autopilot drives this same browser, so you watch every step.
    const pageUrlRef = useRef(HOME_URL);
    const navigate = (url: string) => {
        if (url === pageUrlRef.current) {
            browserRef.current?.reload();
            return;
        }
        pageUrlRef.current = url;
        setPageUrl(url);
        setInputUrl(url);
    };
    const autopilot = useAutopilot({
        navigate,
        inject: (script) => browserRef.current?.injectJavaScript(script),
    });
    const hasProfile = useAtomValue(userHasResumeProfileAtom);
    const lastRun = useAtomValue(lastAutopilotRunAtom);
    const [panelCollapsed, setPanelCollapsed] = useState(false);
    // The web renders on the server first, where the saved queue isn't
    // readable; showing it only after mount keeps hydration consistent.
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);
    const showPanel =
        mounted &&
        (autopilot.busy ||
            autopilot.run.phase !== "idle" ||
            autopilot.applications.length > 0);

    // First launch: the resume is the only thing Jobync ever asks for.
    // biome-ignore lint/correctness/useExhaustiveDependencies: once, on launch
    useEffect(() => {
        if (!hasProfile) requireProfile(() => undefined);
    }, []);

    // With a resume, the autopilot runs on its own: right after the import,
    // then again when the last run is half a day old.
    const startAutopilot = autopilot.start;
    useEffect(() => {
        if (!hasProfile || autopilot.busy) return;
        if (autopilot.run.phase !== "idle") return;
        if (Date.now() - lastRun < AUTO_RUN_INTERVAL_MS) return;
        void startAutopilot();
    }, [
        hasProfile,
        lastRun,
        autopilot.busy,
        autopilot.run.phase,
        startAutopilot,
    ]);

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

    const handleNavigationChange = (state: BrowserNavigation) => {
        setNavState(state);
        setJobDetected(isJobPostingUrl(state.url));
        setInputUrl(state.url);
    };

    const handleUrlSubmit = () => {
        const targetUrl = toNavigableUrl(inputUrl, SEARCH_ENGINE.query);
        if (!targetUrl) return;
        navigate(targetUrl);
    };

    const readPage = (purpose: "manual" | "auto") => {
        extractionRequestIdRef.current += 1;
        const requestId = extractionRequestIdRef.current;
        extractionPurposeRef.current.set(requestId, purpose);
        browserRef.current?.injectJavaScript(buildExtractionScript(requestId));
        return requestId;
    };

    /** A job page finished loading: triage it on the device if that's free. */
    const handleLoadEnd = () => {
        setLoading(false);
        autopilot.onLoadEnd();
        // While the autopilot runs, it does the reading; the device model
        // serves one request at a time.
        if (autopilot.busy) return;
        if (isJobPostingUrl(currentUrl) && autoTriage.wants(currentUrl)) {
            readPage("auto");
        }
    };

    const runAnalyzeForCurrentPage = () => {
        if (isExtracting) return;

        if (autoTriage.verdictFor(currentUrl)) {
            analyzeJob({url: currentUrl, extractedContent: ""});
            return;
        }

        setIsExtracting(true);
        clearExtractionTimeout();

        const requestId = readPage("manual");
        extractionTimerRef.current = setTimeout(() => {
            if (extractionRequestIdRef.current !== requestId) return;

            setIsExtracting(false);
            analyzeJob({url: currentUrl, extractedContent: ""});
        }, EXTRACTION_TIMEOUT_MS);
    };

    const handleAnalyze = () => {
        // Inside the tap: Chrome only starts its model download from a gesture.
        hybridInference.prepareOnDevice();
        requireProfile(runAnalyzeForCurrentPage);
    };

    const handlePageMessage = (data: string) => {
        if (autopilot.onMessage(data)) return;
        try {
            const message = JSON.parse(data) as
                | JobContentMessage
                | JobContentErrorMessage;

            if (typeof message.requestId !== "number") return;
            const purpose = extractionPurposeRef.current.get(message.requestId);
            extractionPurposeRef.current.delete(message.requestId);

            if (purpose === "auto") {
                if (message.type === "JOB_CONTENT" && message.content) {
                    autoTriage.triage(
                        message.url ?? currentUrl,
                        message.content
                    );
                }
                return;
            }
            if (
                purpose !== "manual" ||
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
    const showFab =
        jobDetected &&
        (phase === "idle" || phase === "detected") &&
        !autopilot.busy &&
        (!showPanel || panelCollapsed);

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
                        onPress={() => browserRef.current?.goBack()}
                        disabled={!navState?.canGoBack}
                        style={[
                            screenStyles.navBtn,
                            {opacity: navState?.canGoBack ? 1 : 0.35},
                        ]}
                    >
                        <Icon name="chevron-left" size={22} color={text} />
                    </TouchableWrapper>
                    <TouchableWrapper
                        onPress={() => browserRef.current?.goForward()}
                        disabled={!navState?.canGoForward}
                        style={[
                            screenStyles.navBtn,
                            {opacity: navState?.canGoForward ? 1 : 0.35},
                        ]}
                    >
                        <Icon name="chevron-right" size={22} color={text} />
                    </TouchableWrapper>
                    <TouchableWrapper
                        onPress={() => browserRef.current?.reload()}
                        style={screenStyles.navBtn}
                    >
                        <Icon name="refresh" size={20} color={text} />
                    </TouchableWrapper>
                </View>
            </View>

            {/* ── Browser: WebView on iOS/Android, proxied frame on web ── */}
            <BrowserView
                ref={browserRef}
                url={pageUrl}
                style={screenStyles.webview}
                onNavigationChange={handleNavigationChange}
                onLoadStart={() => setLoading(true)}
                onLoadEnd={handleLoadEnd}
                onMessage={handlePageMessage}
            />

            {/* ── Analyze Job: shows the on-device verdict when there is one */}
            {showFab && (
                <AnalyzeJobButton
                    onPress={handleAnalyze}
                    busy={isExtracting}
                    bottom={insets.bottom + (showPanel ? 72 : SPACING[5])}
                    verdict={autoTriage.verdictFor(currentUrl)}
                />
            )}

            {/* ── Autopilot queue, under the page it is reading ───────── */}
            {showPanel && (
                <AutopilotPanel
                    run={autopilot.run}
                    busy={autopilot.busy}
                    applications={autopilot.applications}
                    bottomInset={insets.bottom}
                    canSubmit={autopilot.canSubmit}
                    rehearsal={autopilot.mode === "rehearse"}
                    collapsed={panelCollapsed}
                    waitingAnswers={autopilot.waitingQuestions.length}
                    waitingApplications={
                        new Set(
                            autopilot.waitingQuestions.flatMap(
                                (question) => question.applicationIds
                            )
                        ).size
                    }
                    onAnswer={autopilot.openSheet}
                    onEditAnswers={autopilot.openSetup}
                    codeWait={autopilot.codeWait}
                    codeReaderAvailable={autopilot.codeReaderAvailable}
                    codeReaderOn={autopilot.codeReaderOn}
                    onAllowCodeReading={autopilot.allowCodeReading}
                    onSubmitCode={autopilot.submitCode}
                    onToggle={() => setPanelCollapsed((value) => !value)}
                    onStop={autopilot.stop}
                    onStart={() => void autopilot.start()}
                    onOpen={(application) => {
                        const reason = application.handoff?.reason;
                        if (reason === "code") {
                            // Send it again: a fresh code arrives and is read.
                            void autopilot.retry(application);
                        } else if (reason === "questions") {
                            autopilot.openSheet();
                        } else if (application.status === "needs-you") {
                            void autopilot.prefill(application);
                        } else {
                            navigate(application.posting.postingUrl);
                        }
                    }}
                />
            )}

            {/* ── Setup: what every form asks, answered once ──────────── */}
            {mounted && (
                <SetupAnswersSheet
                    visible={autopilot.setupOpen}
                    initial={autopilot.standing}
                    homeCountry={autopilot.homeCountry}
                    onSave={autopilot.saveStanding}
                    onClose={autopilot.closeSetup}
                />
            )}

            {/* ── Answers the autopilot needs, asked once ─────────────── */}
            {mounted && (
                <AnswerOnceSheet
                    visible={autopilot.sheetOpen}
                    questions={autopilot.waitingQuestions}
                    onSave={(answers) => void autopilot.saveAnswers(answers)}
                    onClose={autopilot.closeSheet}
                />
            )}

            {/* ── Bottom Sheet ─────────────────────────────────────────── */}
            <JobBottomSheet />
            <ResumeSetupSheet {...resumeSheetProps} />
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
});

export default HomeScreen;
