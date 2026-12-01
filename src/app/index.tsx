import * as SplashScreen from "expo-splash-screen";
import {useAtomValue} from "jotai";
import {useEffect, useRef, useState} from "react";
import {Alert, BackHandler, StyleSheet, View} from "react-native";
import {useKeyboardState} from "react-native-keyboard-controller";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {hybridInference} from "@/ai";
import type {Application} from "@/autopilot/domain/application";
import {situationOf} from "@/autopilot/domain/situation";
import {BrowserView} from "@/browser/BrowserView/BrowserView";
import type {
    BrowserNavigation,
    BrowserViewHandle,
} from "@/browser/BrowserView/types";
import {buildExtractionScript} from "@/browser/jobExtractionScript";
import {isJobPostingUrl, toNavigableUrl} from "@/browser/jobPage";
import {SEARCH_ENGINE} from "@/browser/searchEngine";
import {retell} from "@/companion/domain/story";
import {AccessSheet} from "@/components/AccessSheet/AccessSheet";
import {shouldAskForCodes} from "@/components/AccessSheet/whenToAsk";
import {AnalyzeJobButton} from "@/components/AnalyzeJobButton/AnalyzeJobButton";
import {AnswerOnceSheet} from "@/components/AnswerOnceSheet/AnswerOnceSheet";
import type {DenAction} from "@/components/Den/brief";
import {Den} from "@/components/Den/Den";
import {
    besidePup,
    denSlot,
    type Frame,
    openingPlacement,
    PUP_BASE,
    placementOf,
    stageOf,
} from "@/components/Den/stage";
import {JobBottomSheet} from "@/components/JobBottomSheet/JobBottomSheet";
import {Opening} from "@/components/Opening/Opening";
import {PageBar} from "@/components/PageBar/PageBar";
import {Pup} from "@/components/Pup/Pup";
import {PupStage} from "@/components/Pup/PupStage";
import {ResumeSetupSheet} from "@/components/ResumeSetupSheet/ResumeSetupSheet";
import {SetupAnswersSheet} from "@/components/SetupAnswersSheet/SetupAnswersSheet";
import {TrailLogSheet} from "@/components/TrailLogSheet/TrailLogSheet";
import {useAnalyzeJob} from "@/hooks/useAnalyzeJob";
import {AUTO_RUN_INTERVAL_MS, useAutopilot} from "@/hooks/useAutopilot";
import {useAutoTriage} from "@/hooks/useAutoTriage";
import {useCodeAccess} from "@/hooks/useCodeAccess";
import {useDen} from "@/hooks/useDen";
import {useEmployerReplies} from "@/hooks/useEmployerReplies";
import {useOpening} from "@/hooks/useOpening";
import {usePup} from "@/hooks/usePup";
import {usePupStory} from "@/hooks/usePupStory";
import {useResumeProfileGate} from "@/hooks/useResumeProfileGate";
import {lastAutopilotRunAtom} from "@/stores/autopilotStore";
import {jobPhaseAtom, sheetVisibleAtom} from "@/stores/jobAnalysisStore";
import {userHasResumeProfileAtom} from "@/stores/user";
import {theme} from "@/theme/colors";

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
    const {background} = theme();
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
    // The companion hears the run's milestones as they happen: his body
    // reacts, and his trail log keeps the story.
    const pup = usePup();
    const story = usePupStory();
    // What employers answered: the trail log shows it, the next run learns from it.
    useEmployerReplies(story.heard);
    const autopilot = useAutopilot(
        {
            navigate,
            inject: (script) => browserRef.current?.injectJavaScript(script),
        },
        {
            onMilestone: (milestone) => {
                pup.onMilestone(milestone);
                story.record(milestone);
            },
        }
    );
    const hasProfile = useAtomValue(userHasResumeProfileAtom);
    const lastRun = useAtomValue(lastAutopilotRunAtom);
    const jobSheetVisible = useAtomValue(sheetVisibleAtom);
    const access = useCodeAccess();
    const typing = useKeyboardState((state) => state.isVisible);
    const den = useDen(autopilot, story, hasProfile, access.on);
    // The web renders on the server first, where the saved queue isn't
    // readable; showing it only after mount keeps hydration consistent.
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);

    // Where Aroo and the person are: his den, his trail, or a page.
    const [browsing, setBrowsing] = useState(false);
    const [logOpen, setLogOpen] = useState(false);
    const [size, setSize] = useState<{width: number; height: number} | null>(
        null
    );
    const [sheetTop, setSheetTop] = useState<number | null>(null);
    const stage = stageOf({busy: autopilot.busy, browsing});
    // A run takes the browser: whatever page the person had open, he's out.
    useEffect(() => {
        if (autopilot.busy) setBrowsing(false);
    }, [autopilot.busy]);
    const frame: Frame | null = size
        ? {...size, top: insets.top, bottom: insets.bottom}
        : null;

    // The launch screen drew him at rest; the opening starts from that same
    // frame, so the launch screen goes only once he can be drawn there.
    const ready = mounted && frame !== null;
    const opening = useOpening({ready, still: pup.still});
    useEffect(() => {
        if (ready) void SplashScreen.hideAsync().catch(() => undefined);
    }, [ready]);

    // First launch: the resume is the only thing Aroo ever asks for, once
    // he has reached his den.
    // biome-ignore lint/correctness/useExhaustiveDependencies: once, when the opening ends
    useEffect(() => {
        if (opening.done && !hasProfile) requireProfile(() => undefined);
    }, [opening.done]);

    // With a resume, the autopilot runs on its own: right after the import,
    // then again when the last run is half a day old.
    const startAutopilot = autopilot.start;
    // He asks for what he needs to finish on his own first, then runs.
    const accessPending = access.supported && !access.on && !access.asked;
    useEffect(() => {
        // After the opening: what he replays comes before a new trail.
        if (!opening.done) return;
        if (!hasProfile || autopilot.busy || accessPending) return;
        if (autopilot.run.phase !== "idle") return;
        if (Date.now() - lastRun < AUTO_RUN_INTERVAL_MS) return;
        void startAutopilot();
    }, [
        hasProfile,
        lastRun,
        autopilot.busy,
        autopilot.run.phase,
        startAutopilot,
        accessPending,
        opening.done,
    ]);

    const currentUrl = navState?.url ?? HOME_URL;

    /** Opens what he brought back; a page puts the person on it. */
    const openApplication = (application: Application) => {
        // It may have gone through: sending twice is the person's call.
        if (situationOf(application) === "check-email") {
            Alert.alert(
                "Send again?",
                "Only if no confirmation email arrived. Twice can look careless.",
                [
                    {text: "Cancel", style: "cancel"},
                    {
                        text: "Send again",
                        onPress: () => void autopilot.retry(application),
                    },
                ]
            );
            return;
        }
        if (autopilot.open(application) === "page") setBrowsing(true);
    };

    const onDenAction = (action: DenAction) => {
        switch (action.kind) {
            case "add-resume":
                requireProfile(() => undefined);
                return;
            case "answer":
                autopilot.openSheet();
                return;
            case "open":
                openApplication(action.application);
                return;
            case "search":
                void autopilot.start();
                return;
            case "stop":
                autopilot.stop();
        }
    };

    /** A tap does what his pose is about; on a page, it brings you home. */
    const onPupPress = () => {
        if (stage === "page") {
            setBrowsing(false);
            return;
        }
        switch (pup.intent) {
            case "open":
                // Mid-run the browser is the autopilot's.
                if (pup.subjectApplication && !autopilot.busy) {
                    openApplication(pup.subjectApplication);
                }
                return;
            case "answer":
                autopilot.openSheet();
                return;
            case "code":
            case "greet":
                // The code box is under him already; a greeting is his tilt.
                return;
        }
    };

    // Android's back button walks back through the page, then home to him.
    useEffect(() => {
        if (stage !== "page") return;
        const subscription = BackHandler.addEventListener(
            "hardwareBackPress",
            () => {
                if (navState?.canGoBack) browserRef.current?.goBack();
                else setBrowsing(false);
                return true;
            }
        );
        return () => subscription.remove();
    }, [stage, navState?.canGoBack]);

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
        if (stage === "page") pup.notice();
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

    const showFab =
        stage === "page" &&
        jobDetected &&
        (phase === "idle" || phase === "detected");
    const askingAccess =
        mounted &&
        shouldAskForCodes({
            ...access,
            hasProfile,
            busy: autopilot.busy,
            otherSheet:
                autopilot.sheetOpen ||
                autopilot.setupOpen ||
                jobSheetVisible ||
                resumeSheetProps.visible ||
                logOpen,
        });
    // A sheet with its own Aroo on top, or the keyboard: he steps away
    // while you type, and comes back when it goes.
    const away =
        typing ||
        autopilot.sheetOpen ||
        autopilot.setupOpen ||
        jobSheetVisible ||
        resumeSheetProps.visible ||
        askingAccess;

    return (
        <View
            style={[screenStyles.root, {backgroundColor: background}]}
            onLayout={(event) => {
                const {width, height} = event.nativeEvent.layout;
                setSize({width, height});
            }}
        >
            {/* ── The page: his run to watch, or the person's to use ───── */}
            <PageBar
                mode={stage === "page" ? "browse" : "watch"}
                topInset={insets.top}
                url={currentUrl}
                inputUrl={inputUrl}
                onChangeUrl={setInputUrl}
                onSubmitUrl={handleUrlSubmit}
                // Under the den nobody sees it, and a spinner never lets the screen rest.
                loading={loading && stage !== "den"}
                canGoBack={Boolean(navState?.canGoBack)}
                onBack={() => browserRef.current?.goBack()}
                onReload={() => browserRef.current?.reload()}
                onHome={() => setBrowsing(false)}
            />
            <BrowserView
                ref={browserRef}
                url={pageUrl}
                style={screenStyles.webview}
                onNavigationChange={handleNavigationChange}
                onLoadStart={() => setLoading(true)}
                onLoadEnd={handleLoadEnd}
                onMessage={handlePageMessage}
            />

            {showFab && frame && (
                <AnalyzeJobButton
                    onPress={handleAnalyze}
                    busy={isExtracting}
                    {...besidePup(frame)}
                    verdict={autoTriage.verdictFor(currentUrl)}
                />
            )}

            {/* ── His place: the whole screen, or the ground under the run ── */}
            {mounted && frame && stage !== "page" && (
                <Den
                    stage={stage}
                    brief={den.brief}
                    notice={den.notice}
                    slot={denSlot(frame)}
                    topInset={insets.top}
                    bottomInset={insets.bottom}
                    stats={den.stats}
                    storyLabel={den.storyLabel}
                    first={den.first}
                    logCount={autopilot.applications.length}
                    code={
                        autopilot.codeWait
                            ? {
                                  readerAvailable: access.supported,
                                  readerOn: access.on,
                                  onAllowReading: access.allow,
                                  onSubmit: autopilot.submitCode,
                              }
                            : null
                    }
                    onAction={onDenAction}
                    onLog={() => setLogOpen(true)}
                    onBrowse={() => setBrowsing(true)}
                    onEditAnswers={autopilot.openSetup}
                    onSheetTop={setSheetTop}
                />
            )}

            {/* ── The opening: the launch screen's white, his news on it ─ */}
            {mounted && frame && (
                <Opening
                    active={opening.active}
                    beat={opening.beat}
                    beatStartedAt={opening.beatStartedAt}
                    centerY={frame.height / 2}
                    pupHeight={PUP_BASE * openingPlacement(frame).scale}
                    label={
                        opening.beat?.tally && story.trail
                            ? retell(story.trail).join(" ")
                            : den.brief.headline
                    }
                    onSkip={opening.skip}
                />
            )}

            {/* ── Aroo: one of him, walking between his places ─────── */}
            {mounted && frame && (
                <PupStage
                    placement={
                        opening.active
                            ? openingPlacement(frame)
                            : placementOf(stage, frame, {
                                  sheetTop,
                                  travel: pup.travel,
                              })
                    }
                    away={away && !opening.active}
                >
                    <Pup
                        pose={
                            opening.active
                                ? (opening.beat?.pose ?? "rest")
                                : pup.pose
                        }
                        label={
                            stage === "page"
                                ? `${pup.label} Tap to go back to him.`
                                : pup.label
                        }
                        size={PUP_BASE}
                        panting={pup.panting && !opening.active}
                        night={pup.night}
                        seed={pup.seed}
                        still={pup.still}
                        onPress={opening.active ? opening.skip : onPupPress}
                        onLongPress={pup.toggleSound}
                        longPressLabel={
                            pup.soundOn
                                ? "Turn his sounds off"
                                : "Turn his sounds on"
                        }
                    />
                </PupStage>
            )}

            {mounted && (
                <TrailLogSheet
                    visible={logOpen}
                    chapters={story.chapters}
                    applications={autopilot.applications}
                    onOpen={openApplication}
                    onClose={() => setLogOpen(false)}
                />
            )}

            {/* ── Setup: what every form asks, answered once ──────────── */}
            {mounted && (
                <SetupAnswersSheet
                    visible={autopilot.setupOpen}
                    initial={autopilot.standing}
                    homeCountry={autopilot.homeCountry}
                    onSave={(answers) => {
                        story.taught();
                        autopilot.saveStanding(answers);
                    }}
                    onClose={autopilot.closeSetup}
                />
            )}

            {/* ── Answers the autopilot needs, asked once ─────────────── */}
            {mounted && (
                <AnswerOnceSheet
                    visible={autopilot.sheetOpen}
                    questions={autopilot.waitingQuestions}
                    onSave={(answers) => {
                        story.taught();
                        void autopilot.saveAnswers(answers);
                    }}
                    onClose={autopilot.closeSheet}
                />
            )}

            {/* ── The one access he needs to finish alone, asked once ──── */}
            <AccessSheet
                visible={askingAccess}
                onAllow={access.allow}
                onLater={access.later}
            />

            <JobBottomSheet />
            <ResumeSetupSheet {...resumeSheetProps} />
        </View>
    );
};

const screenStyles = StyleSheet.create({
    root: {
        flex: 1,
    },
    webview: {
        flex: 1,
    },
});

export default HomeScreen;
