import {StyleSheet, Text, TouchableOpacity, View} from "react-native";
import {
    KeyboardAvoidingView,
    KeyboardStickyView,
} from "react-native-keyboard-controller";
import {Button} from "@/components/Button/Button";
import {CodeWait} from "@/components/CodeWait/CodeWait";
import {Icon} from "@/components/Icon/Icon";
import {evidenceHighlight, LABEL, theme} from "@/theme/colors";
import {SHADOW} from "@/theme/shadow";
import {SPACING} from "@/theme/spacing";
import {TYPE} from "@/theme/type";
import type {Brief, DenAction} from "./brief";
import {DEN_BAR} from "./stage";

type Props = {
    stage: "den" | "trail";
    brief: Brief;
    /** How sending works in this build, when it isn't the usual. */
    notice: {readonly label: string; readonly hint: string} | null;
    /** The room kept for him under the top row, in the den. */
    slot: number;
    topInset: number;
    bottomInset: number;
    /** The last trail in three numbers. */
    stats: readonly {readonly value: number; readonly label: string}[] | null;
    /** The same trail in sentences, for screen readers. */
    storyLabel: string;
    /** His newest first, if the last trail had one. */
    first: string | null;
    logCount: number;
    code: {
        readonly readerAvailable: boolean;
        readonly readerOn: boolean;
        readonly onAllowReading: () => void;
        readonly onSubmit: (code: string) => void;
    } | null;
    onAction: (action: DenAction) => void;
    onLog: () => void;
    onBrowse: () => void;
    onEditAnswers: () => void;
    /** Where the trail sheet's top edge is: his ground. */
    onSheetTop: (y: number) => void;
};

const Notice = ({notice}: Pick<Props, "notice">) =>
    notice ? (
        <View
            accessible
            accessibilityLabel={notice.hint}
            style={[styles.notice, {backgroundColor: LABEL.fill}]}
        >
            <Text style={[styles.noticeText, {color: LABEL.secondary}]}>
                {notice.label}
            </Text>
        </View>
    ) : null;

const quietOf = (brief: Brief, onAction: Props["onAction"]) =>
    brief.quiet ? (
        <Button
            variant="plain"
            title={brief.quiet.label}
            destructive={brief.quiet.kind === "stop"}
            onPress={() => brief.quiet && onAction(brief.quiet)}
        />
    ) : null;

/**
 * Hubert's place. In the den he is the screen: one line on where things
 * stand, the one thing to do, and his last trail in three numbers. On the
 * trail it shrinks to the ground he walks under the live page.
 */
export const Den = (props: Props) => {
    const {background, text} = theme();
    const {stage, brief, notice, code, onAction} = props;

    if (stage === "trail") {
        return (
            // Rides on the keyboard while a code is typed; the strip under
            // it (the bottom inset) is the keyboard's, so not added twice.
            <KeyboardStickyView
                offset={{closed: 0, opened: props.bottomInset}}
                onLayout={(event) =>
                    props.onSheetTop(event.nativeEvent.layout.y)
                }
                style={styles.sheetSlot}
            >
                <View
                    style={[
                        styles.sheet,
                        {
                            backgroundColor: background,
                            paddingBottom: props.bottomInset + SPACING[2],
                            ...SHADOW.large,
                        },
                    ]}
                >
                    <View style={styles.trailRow}>
                        <View style={styles.trailText}>
                            <Text
                                numberOfLines={1}
                                style={[TYPE.headline, {color: text}]}
                            >
                                {brief.headline}
                            </Text>
                            {brief.detail ? (
                                <Text
                                    numberOfLines={1}
                                    style={[
                                        TYPE.subheadline,
                                        {color: LABEL.secondary},
                                    ]}
                                >
                                    {brief.detail}
                                </Text>
                            ) : null}
                        </View>
                        <Notice notice={notice} />
                        {quietOf(brief, onAction)}
                    </View>
                    {code && <CodeWait {...code} />}
                    {brief.action && (
                        <Button
                            title={brief.action.label}
                            onPress={() =>
                                brief.action && onAction(brief.action)
                            }
                        />
                    )}
                </View>
            </KeyboardStickyView>
        );
    }

    return (
        <View style={[StyleSheet.absoluteFill, {backgroundColor: background}]}>
            <View
                style={[
                    styles.bar,
                    {marginTop: props.topInset, height: DEN_BAR},
                ]}
            >
                <View style={styles.barStart}>
                    <Notice notice={notice} />
                </View>
                <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Browse jobs yourself"
                    onPress={props.onBrowse}
                    style={styles.icon}
                >
                    <Icon name="web" size={24} color={LABEL.secondary} />
                </TouchableOpacity>
                <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Your answers for application forms"
                    onPress={props.onEditAnswers}
                    style={styles.icon}
                >
                    <Icon
                        name="clipboard-text-outline"
                        size={24}
                        color={LABEL.secondary}
                    />
                </TouchableOpacity>
            </View>
            {/* His room: the stage draws him here. */}
            <View style={{height: props.slot}} />

            {/* Lifts just enough to keep a typed code above the keyboard. */}
            <KeyboardAvoidingView
                behavior="position"
                automaticOffset
                keyboardVerticalOffset={SPACING[4]}
            >
                <View style={styles.now}>
                    <Text
                        accessibilityRole="header"
                        numberOfLines={2}
                        style={[TYPE.title, styles.center, {color: text}]}
                    >
                        {brief.headline}
                    </Text>
                    {brief.detail ? (
                        <Text
                            numberOfLines={2}
                            style={[
                                TYPE.subheadline,
                                styles.center,
                                {color: LABEL.secondary},
                            ]}
                        >
                            {brief.detail}
                        </Text>
                    ) : null}
                    {code && <CodeWait {...code} />}
                    {brief.action && (
                        <Button
                            title={brief.action.label}
                            style={styles.action}
                            onPress={() =>
                                brief.action && onAction(brief.action)
                            }
                        />
                    )}
                    {quietOf(brief, onAction)}
                </View>
            </KeyboardAvoidingView>

            <View style={styles.spacer} />

            {props.stats && (
                <View
                    accessible
                    accessibilityLabel={props.storyLabel || undefined}
                    style={styles.stats}
                >
                    {props.stats.map((stat) => (
                        <View key={stat.label} style={styles.stat}>
                            <Text style={[TYPE.title2, {color: text}]}>
                                {stat.value}
                            </Text>
                            <Text
                                style={[
                                    TYPE.footnote,
                                    {color: LABEL.secondary},
                                ]}
                            >
                                {stat.label}
                            </Text>
                        </View>
                    ))}
                </View>
            )}
            {props.first ? (
                <Text
                    numberOfLines={1}
                    style={[
                        TYPE.footnote,
                        styles.first,
                        {color: text, backgroundColor: evidenceHighlight(0.3)},
                    ]}
                >
                    {props.first}
                </Text>
            ) : null}
            <View style={{paddingBottom: props.bottomInset + SPACING[2]}}>
                {props.logCount > 0 && (
                    <Button
                        variant="plain"
                        title="Trail log"
                        onPress={props.onLog}
                    />
                )}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    bar: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: SPACING[3],
    },
    barStart: {flex: 1, alignItems: "flex-start"},
    icon: {padding: SPACING[2]},
    notice: {
        borderRadius: 999,
        paddingHorizontal: SPACING[3],
        paddingVertical: 4,
    },
    noticeText: {...TYPE.caption, fontWeight: "600"},
    now: {
        alignItems: "center",
        gap: SPACING[2],
        paddingHorizontal: SPACING[6],
    },
    center: {textAlign: "center"},
    action: {marginTop: SPACING[3]},
    spacer: {flex: 1},
    stats: {
        flexDirection: "row",
        justifyContent: "center",
        gap: SPACING[9],
        paddingBottom: SPACING[3],
    },
    stat: {alignItems: "center"},
    first: {
        alignSelf: "center",
        paddingHorizontal: 6,
        borderRadius: 4,
        overflow: "hidden",
        marginBottom: SPACING[1],
    },
    sheetSlot: {position: "absolute", left: 0, right: 0, bottom: 0},
    sheet: {
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        paddingHorizontal: SPACING[5],
        paddingTop: SPACING[4],
        gap: SPACING[3],
    },
    trailRow: {flexDirection: "row", alignItems: "center", gap: SPACING[2]},
    trailText: {flex: 1},
});
