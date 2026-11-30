import {useAtom, useAtomValue, useSetAtom} from "jotai";
import {useEffect, useRef} from "react";
import {
    ActivityIndicator,
    Animated,
    Modal,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    View,
} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {Circle, Svg} from "react-native-svg";
import {INFERENCE_SOURCE_LABEL} from "@/ai";
import type {Pose} from "@/companion/domain/pose";
import {PUP_NAME} from "@/companion/domain/tuning";
import {EvidenceList} from "@/components/EvidenceList/EvidenceList";
import {Icon} from "@/components/Icon/Icon";
import {PupPerch} from "@/components/Pup/PupPerch";
import {Text} from "@/components/Text/Text";
import {TouchableWrapper} from "@/components/TouchableWrapper/TouchableWrapper";
import {VERDICT_DISPLAY} from "@/components/verdictDisplay";
import type {JobAnalysis, JobDocument, JobPhase} from "@/models/job";
import {
    generateDocumentsAtom,
    jobAnalysisAtom,
    jobDocumentsAtom,
    jobPhaseAtom,
    resetJobAtom,
    sheetVisibleAtom,
} from "@/stores/jobAnalysisStore";
import {theme} from "@/theme/colors";
import {SHADOW} from "@/theme/shadow";
import {SPACING} from "@/theme/spacing";
import {previewPdf, shareManyPdfs, sharePdf} from "@/utils/pdf";
import {styles} from "./JobBottomSheet.styles";

/** What he does over this sheet: sniffs while it reads, then shows the verdict. */
const perchOf = (
    phase: JobPhase,
    analysis: JobAnalysis | null
): {pose: Pose; label: string} => {
    if (phase === "analyzing") {
        return {
            pose: "sniff-trail",
            label: `${PUP_NAME} is reading the posting.`,
        };
    }
    if (phase === "generating") {
        return {
            pose: "sniff-air",
            label: `${PUP_NAME} is writing your documents.`,
        };
    }
    if (phase === "generated") {
        return {pose: "fetch", label: `${PUP_NAME} brought your documents.`};
    }
    switch (analysis?.verdict) {
        case "apply":
            return {
                pose: "point",
                label: `${PUP_NAME} points: worth applying.`,
            };
        case "stretch":
            return {
                pose: "notice",
                label: `${PUP_NAME} is interested: a stretch.`,
            };
        case "skip":
            return {
                pose: "walk-past",
                label: `${PUP_NAME} walks past this one.`,
            };
        default:
            return {pose: "rest", label: PUP_NAME};
    }
};

// ─── Match ring (SVG arc) ────────────────────────────────────────────────────

type MatchRingProps = {percentage: number; accent: string; lightness: string};

const MatchRing = ({percentage, accent, lightness}: MatchRingProps) => {
    const SIZE = 72;
    const STROKE = 5;
    const R = (SIZE - STROKE) / 2;
    const CIRCUMFERENCE = 2 * Math.PI * R;
    const offset = CIRCUMFERENCE - (percentage / 100) * CIRCUMFERENCE;

    return (
        <View style={styles.matchRingContainer}>
            <Svg width={SIZE} height={SIZE}>
                <Circle
                    cx={SIZE / 2}
                    cy={SIZE / 2}
                    r={R}
                    stroke={lightness}
                    strokeWidth={STROKE}
                    fill="none"
                />
                <Circle
                    cx={SIZE / 2}
                    cy={SIZE / 2}
                    r={R}
                    stroke={accent}
                    strokeWidth={STROKE}
                    fill="none"
                    strokeDasharray={`${CIRCUMFERENCE}`}
                    strokeDashoffset={`${offset}`}
                    strokeLinecap="round"
                    rotation="-90"
                    origin={`${SIZE / 2}, ${SIZE / 2}`}
                />
            </Svg>
            <View style={styles.matchRingText}>
                <Text style={[styles.matchPercentage, {color: accent}]}>
                    {percentage}%
                </Text>
                <Text style={[styles.matchLabel, {color: accent}]}>MATCH</Text>
            </View>
        </View>
    );
};

// ─── Document row ────────────────────────────────────────────────────────────

type DocRowProps = {
    doc: JobDocument;
    accent: string;
    lightness: string;
    onPreview: () => void;
    onDownload: () => void;
};

const DocumentRow = ({
    doc,
    accent,
    lightness,
    onPreview,
    onDownload,
}: DocRowProps) => {
    const {text} = theme();
    const isReady = doc.status === "ready";
    const isError = doc.status === "error";
    const iconName = doc.type === "resume" ? "file-document" : "file-account";

    return (
        <View
            style={[styles.documentItem, {backgroundColor: `${lightness}55`}]}
        >
            <View
                style={[styles.documentIconBox, {backgroundColor: lightness}]}
            >
                <Icon name={iconName} size={20} color={accent} />
            </View>

            <View style={styles.documentInfo}>
                <Text style={styles.documentName} numberOfLines={1}>
                    {doc.name}...
                </Text>
                <Text style={[styles.documentSubtitle, {color: `${text}99`}]}>
                    {doc.status === "generating"
                        ? "Generating..."
                        : doc.status === "error"
                          ? (doc.errorMessage ?? "Generation failed")
                          : doc.subtitle}
                </Text>
            </View>

            {isReady ? (
                <View style={styles.documentActions}>
                    <TouchableWrapper
                        style={[
                            styles.documentActionButton,
                            {backgroundColor: lightness},
                        ]}
                        onPress={onPreview}
                    >
                        <Icon name="eye-outline" size={16} color={accent} />
                    </TouchableWrapper>
                    <TouchableWrapper
                        style={[
                            styles.documentActionButton,
                            {backgroundColor: lightness},
                        ]}
                        onPress={onDownload}
                    >
                        <Icon
                            name="download-outline"
                            size={16}
                            color={accent}
                        />
                    </TouchableWrapper>
                </View>
            ) : isError ? (
                <Icon name="alert-circle-outline" size={18} color="#DC2626" />
            ) : (
                <ActivityIndicator size="small" color={accent} />
            )}
        </View>
    );
};

// ─── Main component ──────────────────────────────────────────────────────────

export const JobBottomSheet = () => {
    const {accent, background, text, lightness} = theme();
    const insets = useSafeAreaInsets();

    const [visible, setVisible] = useAtom(sheetVisibleAtom);
    const phase = useAtomValue(jobPhaseAtom);
    const analysis = useAtomValue(jobAnalysisAtom);
    const documents = useAtomValue(jobDocumentsAtom);
    const generateDocuments = useSetAtom(generateDocumentsAtom);
    const reset = useSetAtom(resetJobAtom);

    // Slide-up animation
    const translateY = useRef(new Animated.Value(600)).current;

    useEffect(() => {
        if (visible) {
            Animated.spring(translateY, {
                toValue: 0,
                useNativeDriver: true,
                damping: 20,
                stiffness: 160,
            }).start();
        } else {
            translateY.setValue(600);
        }
    }, [visible, translateY]);

    const handleClose = () => {
        Animated.timing(translateY, {
            toValue: 600,
            duration: 220,
            useNativeDriver: true,
        }).start(() => {
            setVisible(false);
            reset();
        });
    };

    // ── Loading / analyzing ──────────────────────────────────────────────────

    const renderAnalyzing = () => (
        <View style={styles.loadingContainer}>
            <Text style={[styles.loadingText, {color: `${text}99`}]}>
                Reading the posting against your resume…
            </Text>
        </View>
    );

    // ── Analysis view ────────────────────────────────────────────────────────

    const renderAnalysis = () => {
        if (!analysis) return null;
        const atsColor =
            analysis.atsScore === "High Match"
                ? "#16A34A"
                : analysis.atsScore === "Medium Match"
                  ? "#D97706"
                  : "#DC2626";
        const verdict = VERDICT_DISPLAY[analysis.verdict];

        return (
            <>
                {/* Header */}
                <View style={styles.headerRow}>
                    <View style={styles.headerLeft}>
                        <Text
                            style={[
                                styles.detectedLabel,
                                {color: verdict.color},
                            ]}
                        >
                            {verdict.label}
                        </Text>
                        <Text style={[styles.companyName, {color: text}]}>
                            {analysis.company}
                        </Text>
                        <Text style={[styles.jobTitle, {color: `${text}99`}]}>
                            {analysis.title}
                        </Text>
                    </View>
                    <MatchRing
                        percentage={analysis.matchPercentage}
                        accent={accent}
                        lightness={lightness}
                    />
                </View>

                {/* ATS + Missing Skills */}
                <View style={styles.atsRow}>
                    <View style={styles.atsColumn}>
                        <Text
                            style={[
                                styles.atsSectionLabel,
                                {color: `${text}88`},
                            ]}
                        >
                            ATS SCORE
                        </Text>
                        <View style={styles.atsValueRow}>
                            <View
                                style={[
                                    styles.atsDot,
                                    {backgroundColor: atsColor},
                                ]}
                            />
                            <Text style={[styles.atsValue, {color: atsColor}]}>
                                {analysis.atsScore}
                            </Text>
                        </View>
                    </View>
                    <View style={[styles.atsColumn, {alignItems: "flex-end"}]}>
                        <Text
                            style={[
                                styles.atsSectionLabel,
                                {color: `${text}88`},
                            ]}
                        >
                            MISSING SKILLS
                        </Text>
                        <View style={styles.missingChipsRow}>
                            {analysis.missingSkills.map(({text: kw}) => (
                                <View
                                    key={kw}
                                    style={[
                                        styles.missingChip,
                                        {
                                            borderColor: "#DC2626" + "55",
                                            backgroundColor: "#DC262611",
                                        },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.missingChipText,
                                            {color: "#DC2626"},
                                        ]}
                                    >
                                        {kw}
                                    </Text>
                                </View>
                            ))}
                        </View>
                    </View>
                </View>

                {/* Where it ran: the hybrid model, made visible */}
                <Text
                    accessibilityLabel={`Analyzed ${INFERENCE_SOURCE_LABEL[analysis.inferenceSource]}`}
                    style={[styles.atsSectionLabel, {color: `${text}88`}]}
                >
                    {analysis.inferenceSource === "on-device"
                        ? "● ANALYZED ON THIS DEVICE · PRIVATE · FREE"
                        : "● ANALYZED IN THE CLOUD"}
                </Text>

                {/* Divider */}
                <View style={[styles.divider, {backgroundColor: lightness}]} />

                {/* Dealbreakers: only ones the posting's own words back up */}
                {analysis.dealbreakers.length > 0 && (
                    <>
                        <Text
                            style={[styles.sectionHeading, {color: "#DC2626"}]}
                        >
                            DEALBREAKERS
                        </Text>
                        <EvidenceList
                            claims={analysis.dealbreakers}
                            color="#DC2626"
                        />
                    </>
                )}

                {/* The one next step */}
                {analysis.nextStep ? (
                    <>
                        <Text
                            style={[
                                styles.sectionHeading,
                                {color: `${text}88`},
                            ]}
                        >
                            YOUR NEXT STEP
                        </Text>
                        <Text style={[styles.summary, {color: text}]}>
                            {analysis.nextStep}
                        </Text>
                    </>
                ) : null}

                {/* Gaps, in the posting's own words */}
                {analysis.missingSkills.some((claim) => claim.quote) && (
                    <>
                        <Text
                            style={[
                                styles.sectionHeading,
                                {color: `${text}88`},
                            ]}
                        >
                            WHAT THE POSTING ASKS FOR
                        </Text>
                        <EvidenceList
                            claims={analysis.missingSkills.filter(
                                (claim) => claim.quote
                            )}
                            color="#D97706"
                        />
                    </>
                )}

                {/* Summary */}
                <Text style={[styles.sectionHeading, {color: `${text}88`}]}>
                    SUMMARY
                </Text>
                <Text style={[styles.summary, {color: `${text}dd`}]}>
                    {analysis.summary}
                </Text>

                {/* Matching skills */}
                <Text style={[styles.sectionHeading, {color: `${text}88`}]}>
                    MATCHING SKILLS
                </Text>
                <View style={styles.chipsWrap}>
                    {analysis.matchingSkills.map((s) => (
                        <View
                            key={s}
                            style={[
                                styles.missingChip,
                                {
                                    borderColor: "#16A34A55",
                                    backgroundColor: "#16A34A11",
                                },
                            ]}
                        >
                            <Text
                                style={[
                                    styles.missingChipText,
                                    {color: "#16A34A"},
                                ]}
                            >
                                {s}
                            </Text>
                        </View>
                    ))}
                </View>

                {/* Improvement suggestions */}
                <Text style={[styles.sectionHeading, {color: `${text}88`}]}>
                    IMPROVEMENT SUGGESTIONS
                </Text>
                {analysis.improvementSuggestions.map((s) => (
                    <View key={s} style={styles.suggestionItem}>
                        <View
                            style={[
                                styles.suggestionBullet,
                                {backgroundColor: accent},
                            ]}
                        />
                        <Text
                            style={[
                                styles.suggestionText,
                                {color: `${text}dd`},
                            ]}
                        >
                            {s}
                        </Text>
                    </View>
                ))}

                {/* CTA */}
                <View style={[styles.ctaSection, {borderTopColor: lightness}]}>
                    <Text style={[styles.readyLabel, {color: `${text}88`}]}>
                        READY TO APPLY?
                    </Text>
                    <TouchableWrapper
                        style={[
                            styles.generateButton,
                            {backgroundColor: accent, ...SHADOW.medium},
                        ]}
                        onPress={() => generateDocuments()}
                    >
                        <Icon name="auto-fix" size={18} color="#ffffff" />
                        <Text style={styles.generateButtonText}>
                            Generate Resume &amp; Cover Letter
                        </Text>
                    </TouchableWrapper>
                </View>
            </>
        );
    };

    // ── Generating / generated ───────────────────────────────────────────────

    const renderDocuments = () => {
        if (!analysis) return null;
        const readyUris = documents
            .map((doc) => doc.localUri)
            .filter((uri): uri is string => Boolean(uri));

        return (
            <>
                {/* Compact header */}
                <View style={[styles.headerRow, {marginBottom: SPACING[3]}]}>
                    <View style={styles.headerLeft}>
                        <Text
                            style={[
                                styles.detectedLabel,
                                {
                                    color: VERDICT_DISPLAY[analysis.verdict]
                                        .color,
                                },
                            ]}
                        >
                            {VERDICT_DISPLAY[analysis.verdict].label}
                        </Text>
                        <Text style={[styles.companyName, {color: text}]}>
                            {analysis.company}
                        </Text>
                        <Text style={[styles.jobTitle, {color: `${text}99`}]}>
                            {analysis.title}
                        </Text>
                    </View>
                    <MatchRing
                        percentage={analysis.matchPercentage}
                        accent={accent}
                        lightness={lightness}
                    />
                </View>

                <View style={[styles.divider, {backgroundColor: lightness}]} />

                {/* Documents */}
                <Text
                    style={[
                        styles.readyLabel2,
                        {color: `${text}88`, marginTop: SPACING[2]},
                    ]}
                >
                    READY TO REVIEW
                </Text>
                {documents.map((doc) => (
                    <DocumentRow
                        key={doc.id}
                        doc={doc}
                        accent={accent}
                        lightness={lightness}
                        onPreview={() => previewPdf(doc.localUri)}
                        onDownload={() => sharePdf(doc.localUri)}
                    />
                ))}

                {/* Download all row */}
                {phase === "generated" && (
                    <View
                        style={[
                            styles.downloadAllRow,
                            {borderTopColor: lightness},
                        ]}
                    >
                        <TouchableWrapper
                            style={styles.downloadAllButton}
                            onPress={() => shareManyPdfs(readyUris)}
                        >
                            <Icon
                                name="download-outline"
                                size={18}
                                color={accent}
                            />
                            <Text
                                style={[
                                    styles.downloadAllText,
                                    {color: accent},
                                ]}
                            >
                                DOWNLOAD ALL
                            </Text>
                        </TouchableWrapper>
                        <View style={styles.downloadAllActions}>
                            <TouchableWrapper onPress={() => {}}>
                                <Icon
                                    name="share-variant-outline"
                                    size={22}
                                    color={`${text}99`}
                                />
                            </TouchableWrapper>
                            <TouchableWrapper onPress={() => {}}>
                                <Icon
                                    name="bookmark-outline"
                                    size={22}
                                    color={`${text}99`}
                                />
                            </TouchableWrapper>
                        </View>
                    </View>
                )}
            </>
        );
    };

    const showDocumentView = phase === "generating" || phase === "generated";

    return (
        <Modal
            visible={visible}
            transparent
            animationType="none"
            onRequestClose={handleClose}
            statusBarTranslucent
        >
            {/* Scrim */}
            <View style={styles.overlay}>
                <TouchableOpacity
                    style={StyleSheet.absoluteFill}
                    activeOpacity={1}
                    onPress={handleClose}
                />
                {/* Sheet */}
                <Animated.View
                    style={[
                        styles.sheet,
                        {
                            backgroundColor: background,
                            paddingBottom: insets.bottom + SPACING[4],
                            transform: [{translateY}],
                            ...SHADOW.extraLarge,
                        },
                    ]}
                >
                    <PupPerch {...perchOf(phase, analysis)} />
                    {/* Drag handle */}
                    <View style={styles.handle} />

                    <ScrollView
                        contentContainerStyle={styles.scrollContent}
                        showsVerticalScrollIndicator={false}
                        bounces={false}
                    >
                        {phase === "analyzing" && renderAnalyzing()}
                        {phase === "analyzed" && renderAnalysis()}
                        {showDocumentView && renderDocuments()}
                    </ScrollView>
                </Animated.View>
            </View>
        </Modal>
    );
};
