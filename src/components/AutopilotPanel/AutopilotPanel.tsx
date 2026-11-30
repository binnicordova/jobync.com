import {useState} from "react";
import {
    FlatList,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import type {InferenceSource} from "@/ai";
import type {
    Application,
    ApplicationStatus,
} from "@/autopilot/domain/application";
import {
    DEFAULT_WEEKLY_BUDGET,
    remainingBudget,
} from "@/autopilot/domain/budget";
import {Icon} from "@/components/Icon/Icon";
import type {AutopilotRunState} from "@/stores/autopilotStore";
import {theme} from "@/theme/colors";
import {FONT_FAMILY} from "@/theme/fonts";
import {SHADOW} from "@/theme/shadow";
import {SPACING} from "@/theme/spacing";

type Props = {
    run: AutopilotRunState;
    busy: boolean;
    applications: readonly Application[];
    bottomInset: number;
    canSubmit: boolean;
    rehearsal: boolean;
    collapsed: boolean;
    /** Questions waiting for the person, and the applications behind them. */
    waitingAnswers: number;
    waitingApplications: number;
    onAnswer: () => void;
    /** Opens the setup answers to change them. */
    onEditAnswers: () => void;
    /** A form waiting for a security code right now. */
    codeWait: {readonly id: string; readonly company: string} | null;
    /** Android can read the code from notifications once allowed. */
    codeReaderAvailable: boolean;
    codeReaderOn: boolean;
    onAllowCodeReading: () => void;
    onSubmitCode: (code: string) => void;
    onToggle: () => void;
    onStop: () => void;
    onStart: () => void;
    onOpen: (application: Application) => void;
};

/**
 * What the chip says. "Needs you" only when something truly waits on the
 * person; a rehearsal's filled form reads "Ready", a skipped one "Not sent".
 */
const statusOf = (item: Application) => {
    const reason = item.handoff?.reason;
    if (item.status === "needs-you" && reason === "rehearsal") {
        return {label: "Ready", color: "#15803d"};
    }
    if (item.status === "needs-you" && reason === "code") {
        return {label: "Tap to send again", color: "#b45309"};
    }
    if (
        (item.status === "needs-you" && reason === "finish") ||
        reason === "captcha"
    ) {
        return {label: "Tap to finish", color: "#2563eb"};
    }
    // It may have gone through: never offered as "send again" (duplicates).
    if (item.status === "needs-you" && reason === "unconfirmed") {
        return {label: "Check email", color: "#0891b2"};
    }
    if (item.status === "passed" && reason) {
        return {label: "Not sent", color: "#94a3b8"};
    }
    return STATUS[item.status];
};

const STATUS: Record<ApplicationStatus, {label: string; color: string}> = {
    queued: {label: "Queued", color: "#64748b"},
    reading: {label: "Reading", color: "#2563eb"},
    drafting: {label: "Writing", color: "#7c3aed"},
    submitting: {label: "Sending", color: "#0891b2"},
    sent: {label: "Sent", color: "#15803d"},
    "needs-you": {label: "Needs you", color: "#b45309"},
    passed: {label: "Passed over", color: "#94a3b8"},
    failed: {label: "Failed", color: "#dc2626"},
};

const WHERE: Record<InferenceSource, string> = {
    "on-device": "on this device",
    cloud: "in the cloud",
};

const where = (application: Application) =>
    [
        application.matchPercentage !== undefined &&
            `${application.matchPercentage}% match`,
        application.judgedBy && `judged: ${WHERE[application.judgedBy]}`,
        application.letterBy && `letter: ${WHERE[application.letterBy]}`,
    ]
        .filter(Boolean)
        .join(" · ");

/**
 * The autopilot's queue under the live page. The page above shows what it is
 * reading, with the posting's own sentences marked; this shows where each
 * application stands and what, if anything, waits for the person.
 */
export const AutopilotPanel = ({
    run,
    busy,
    applications,
    bottomInset,
    canSubmit,
    rehearsal,
    collapsed,
    waitingAnswers,
    waitingApplications,
    onAnswer,
    onEditAnswers,
    codeWait,
    codeReaderAvailable,
    codeReaderOn,
    onAllowCodeReading,
    onSubmitCode,
    onToggle,
    onStop,
    onStart,
    onOpen,
}: Props) => {
    const {background, text, accent} = theme();
    const [pasted, setPasted] = useState("");
    const recent = [...applications]
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 30);
    const count = (status: ApplicationStatus) =>
        applications.filter((app) => app.status === status).length;
    const left = remainingBudget(applications);
    // A rehearsal's filled form is ready, not waiting on the person.
    const ready = applications.filter(
        (app) =>
            app.status === "needs-you" && app.handoff?.reason === "rehearsal"
    ).length;
    const waitingOnYou = count("needs-you") - ready;

    return (
        <View
            style={[
                styles.panel,
                {
                    backgroundColor: background,
                    paddingBottom: bottomInset + SPACING[2],
                    ...SHADOW.large,
                },
                collapsed ? styles.collapsed : styles.expanded,
            ]}
        >
            <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={
                    collapsed
                        ? "Show the autopilot queue"
                        : "Hide the autopilot queue"
                }
                onPress={onToggle}
                style={styles.header}
            >
                <View
                    style={[
                        styles.dot,
                        {backgroundColor: busy ? accent : `${text}44`},
                    ]}
                />
                <Text numberOfLines={2} style={[styles.detail, {color: text}]}>
                    {run.detail || "Autopilot is ready."}
                </Text>
                <Icon
                    name={collapsed ? "chevron-up" : "chevron-down"}
                    size={20}
                    color={`${text}99`}
                />
            </TouchableOpacity>

            {!collapsed && (
                <>
                    <Text style={[styles.meta, {color: `${text}aa`}]}>
                        {[
                            `Sent ${count("sent")}`,
                            ready > 0 ? `Ready ${ready}` : null,
                            `Needs you ${waitingOnYou}`,
                            `${left} of ${DEFAULT_WEEKLY_BUDGET} left this week`,
                        ]
                            .filter(Boolean)
                            .join(" · ")}
                    </Text>
                    <View style={styles.row}>
                        <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityLabel="Your answers for application forms"
                            onPress={onEditAnswers}
                            style={[styles.action, {borderColor: `${text}33`}]}
                        >
                            <Text
                                style={[
                                    styles.actionText,
                                    {color: `${text}aa`},
                                ]}
                            >
                                Your answers
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            accessibilityRole="button"
                            onPress={busy ? onStop : onStart}
                            style={[
                                styles.action,
                                {borderColor: busy ? "#dc2626" : accent},
                            ]}
                        >
                            <Text
                                style={[
                                    styles.actionText,
                                    {color: busy ? "#dc2626" : accent},
                                ]}
                            >
                                {busy ? "Stop" : "Search again"}
                            </Text>
                        </TouchableOpacity>
                    </View>
                    {codeWait && (
                        <View style={[styles.code, {borderColor: accent}]}>
                            <Text style={[styles.answersText, {color: text}]}>
                                {codeReaderOn
                                    ? `${codeWait.company} sent a security code. Reading it from your notifications…`
                                    : `${codeWait.company} sent you a security code to finish the application.`}
                            </Text>
                            {codeReaderAvailable && !codeReaderOn && (
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    onPress={onAllowCodeReading}
                                    style={[
                                        styles.action,
                                        {
                                            borderColor: accent,
                                            alignSelf: "flex-start",
                                        },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.actionText,
                                            {color: accent},
                                        ]}
                                    >
                                        Let Jobync read codes from notifications
                                    </Text>
                                </TouchableOpacity>
                            )}
                            {!codeReaderOn && (
                                <View style={styles.codeRow}>
                                    <TextInput
                                        accessibilityLabel="Security code"
                                        value={pasted}
                                        onChangeText={setPasted}
                                        placeholder="Or paste the code"
                                        placeholderTextColor={`${text}55`}
                                        autoCapitalize="characters"
                                        style={[
                                            styles.codeInput,
                                            {
                                                color: text,
                                                borderColor: `${text}33`,
                                            },
                                        ]}
                                    />
                                    <TouchableOpacity
                                        accessibilityRole="button"
                                        disabled={pasted.trim().length < 4}
                                        onPress={() => {
                                            onSubmitCode(pasted.trim());
                                            setPasted("");
                                        }}
                                        style={[
                                            styles.action,
                                            {borderColor: accent},
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.actionText,
                                                {color: accent},
                                            ]}
                                        >
                                            Use code
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>
                    )}
                    {waitingAnswers > 0 && (
                        <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityLabel={`Answer ${waitingAnswers} questions to send ${waitingApplications} applications`}
                            onPress={onAnswer}
                            style={[styles.answers, {borderColor: "#b45309"}]}
                        >
                            <Text
                                style={[styles.answersText, {color: "#b45309"}]}
                            >
                                {`${waitingApplications} ${waitingApplications === 1 ? "application waits" : "applications wait"} for ${
                                    waitingAnswers === 1
                                        ? "one answer"
                                        : `${waitingAnswers} answers`
                                } you give once`}
                            </Text>
                            <Text
                                style={[styles.actionText, {color: "#b45309"}]}
                            >
                                Answer
                            </Text>
                        </TouchableOpacity>
                    )}
                    {run.plan && run.plan.roles.length > 0 && (
                        <Text
                            numberOfLines={1}
                            style={[styles.meta, {color: `${text}88`}]}
                        >
                            {`Looking for ${run.plan.roles.slice(0, 3).join(", ")}${
                                run.planBy
                                    ? ` · planned ${WHERE[run.planBy]}`
                                    : ""
                            }`}
                        </Text>
                    )}
                    {(!canSubmit || rehearsal) && (
                        <Text style={[styles.meta, {color: "#b45309"}]}>
                            {!canSubmit
                                ? "On the web the autopilot finds, judges and writes; sending happens on your phone."
                                : "Rehearsal: forms are filled, the send button stays yours."}
                        </Text>
                    )}
                    <FlatList
                        data={recent}
                        keyExtractor={(item) => item.id}
                        style={styles.list}
                        ListEmptyComponent={
                            <Text
                                style={[
                                    styles.meta,
                                    {
                                        color: `${text}88`,
                                        paddingVertical: SPACING[3],
                                    },
                                ]}
                            >
                                {busy
                                    ? "Finding postings that match your resume…"
                                    : "Nothing handled yet."}
                            </Text>
                        }
                        renderItem={({item}) => {
                            const status = statusOf(item);
                            return (
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    accessibilityLabel={`${item.posting.title} at ${item.posting.company}, ${status.label}`}
                                    onPress={() => onOpen(item)}
                                    style={[
                                        styles.item,
                                        {borderBottomColor: `${text}14`},
                                    ]}
                                >
                                    <View style={styles.itemText}>
                                        <Text
                                            numberOfLines={1}
                                            style={[
                                                styles.title,
                                                {color: text},
                                            ]}
                                        >
                                            {item.posting.title}
                                        </Text>
                                        <Text
                                            numberOfLines={1}
                                            style={[
                                                styles.meta,
                                                {color: `${text}99`},
                                            ]}
                                        >
                                            {[
                                                item.posting.company,
                                                item.posting.location,
                                            ]
                                                .filter(Boolean)
                                                .join(" · ")}
                                        </Text>
                                        {where(item) ? (
                                            <Text
                                                numberOfLines={1}
                                                style={[
                                                    styles.meta,
                                                    {color: `${text}77`},
                                                ]}
                                            >
                                                {where(item)}
                                            </Text>
                                        ) : null}
                                        {item.handoff ? (
                                            <Text
                                                numberOfLines={2}
                                                style={[
                                                    styles.meta,
                                                    {color: "#b45309"},
                                                ]}
                                            >
                                                {item.handoff.detail}
                                            </Text>
                                        ) : null}
                                        {item.suspiciousLines ? (
                                            <Text
                                                style={[
                                                    styles.meta,
                                                    {color: "#dc2626"},
                                                ]}
                                            >
                                                {`This posting had ${item.suspiciousLines} line${item.suspiciousLines > 1 ? "s" : ""} addressed to AI; removed before judging.`}
                                            </Text>
                                        ) : null}
                                    </View>
                                    <View
                                        style={[
                                            styles.chip,
                                            {
                                                backgroundColor: `${status.color}1a`,
                                            },
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.chipText,
                                                {color: status.color},
                                            ]}
                                        >
                                            {status.label}
                                        </Text>
                                    </View>
                                </TouchableOpacity>
                            );
                        }}
                    />
                </>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    panel: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        borderTopLeftRadius: 16,
        borderTopRightRadius: 16,
        paddingHorizontal: SPACING[4],
        paddingTop: SPACING[2],
    },
    expanded: {maxHeight: "46%"},
    collapsed: {},
    header: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING[2],
        paddingVertical: SPACING[2],
    },
    dot: {width: 8, height: 8, borderRadius: 4},
    detail: {flex: 1, fontSize: 13, fontFamily: FONT_FAMILY.LATO_BOLD},
    // The two actions sit on their own line, so they never run off a phone.
    row: {
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        gap: SPACING[2],
        marginTop: SPACING[2],
    },
    meta: {fontSize: 12, fontFamily: FONT_FAMILY.LATO_REGULAR, marginTop: 2},
    action: {
        borderWidth: 1,
        borderRadius: 14,
        paddingHorizontal: SPACING[3],
        paddingVertical: SPACING[1],
    },
    actionText: {fontSize: 12, fontFamily: FONT_FAMILY.LATO_BOLD},
    answers: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING[2],
        borderWidth: 1,
        borderRadius: 10,
        paddingHorizontal: SPACING[3],
        paddingVertical: SPACING[2],
        marginTop: SPACING[2],
    },
    answersText: {flex: 1, fontSize: 12, fontFamily: FONT_FAMILY.LATO_BOLD},
    code: {
        borderWidth: 1,
        borderRadius: 10,
        padding: SPACING[3],
        marginTop: SPACING[2],
        gap: SPACING[2],
    },
    codeRow: {flexDirection: "row", alignItems: "center", gap: SPACING[2]},
    codeInput: {
        flex: 1,
        borderWidth: 1,
        borderRadius: 8,
        paddingHorizontal: SPACING[2],
        paddingVertical: 6,
        fontSize: 14,
        letterSpacing: 2,
    },
    list: {marginTop: SPACING[2]},
    item: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: SPACING[2],
        paddingVertical: SPACING[2],
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    itemText: {flex: 1},
    title: {fontSize: 14, fontFamily: FONT_FAMILY.LATO_BOLD},
    chip: {
        borderRadius: 10,
        paddingHorizontal: SPACING[2],
        paddingVertical: 2,
        marginTop: 2,
    },
    chipText: {fontSize: 11, fontFamily: FONT_FAMILY.LATO_BOLD},
});
