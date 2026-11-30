import {useEffect, useState} from "react";
import {
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import type {Topic} from "@/autopilot/domain/answerMemory";
import type {WaitingQuestion} from "@/stores/autopilotStore";
import {theme} from "@/theme/colors";
import {FONT_FAMILY} from "@/theme/fonts";
import {SPACING} from "@/theme/spacing";

type Props = {
    visible: boolean;
    questions: readonly WaitingQuestion[];
    onSave: (answers: Record<string, string>) => void;
    onClose: () => void;
};

const MAX_CHIPS = 8;

/** Hints in the shape the forms expect, not a sample of someone's data. */
const PLACEHOLDER: Partial<Record<Topic, string>> = {
    salary: "Amount and currency, per year",
    "start-date": "e.g. two weeks after an offer",
    essay: "A few sentences in your words",
};

const choicesFor = (question: WaitingQuestion): readonly string[] => {
    if (question.options.length > 0 && question.options.length <= MAX_CHIPS) {
        return question.options;
    }
    // A single checkbox (a consent or a confirmation) is a yes or a no.
    return question.kind === "checkbox" && question.options.length === 0
        ? ["Yes", "No"]
        : [];
};

/**
 * Everything the autopilot couldn't answer from the resume or from earlier
 * answers, asked together and once. Answers stay on this device; every
 * application that waited for them goes out as soon as they're saved.
 */
export const AnswerOnceSheet = ({
    visible,
    questions,
    onSave,
    onClose,
}: Props) => {
    const {background, text, accent} = theme();
    // Keep the buttons above Android\'s navigation bar and the iPhone home bar.
    const insets = useSafeAreaInsets();
    const [answers, setAnswers] = useState<Record<string, string>>({});

    useEffect(() => {
        if (visible) setAnswers({});
    }, [visible]);

    const waitingApplications = new Set(
        questions.flatMap((question) => question.applicationIds)
    ).size;
    const answered = questions.filter((question) =>
        answers[question.key]?.trim()
    ).length;
    const set = (key: string, value: string) =>
        setAnswers((current) => ({...current, [key]: value}));

    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={onClose}
        >
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : undefined}
                style={styles.backdrop}
            >
                <View
                    style={[
                        styles.sheet,
                        {
                            backgroundColor: background,
                            paddingBottom: insets.bottom + SPACING[4],
                        },
                    ]}
                >
                    <Text style={[styles.title, {color: text}]}>
                        {`${waitingApplications} ${waitingApplications === 1 ? "application waits" : "applications wait"} for ${
                            questions.length === 1
                                ? "one answer"
                                : `${questions.length} answers`
                        }`}
                    </Text>
                    <Text style={[styles.note, {color: `${text}99`}]}>
                        You answer each question once. It stays on this phone,
                        and every future form that asks it, in any wording, gets
                        the same answer.
                    </Text>

                    <ScrollView
                        style={styles.list}
                        keyboardShouldPersistTaps="handled"
                    >
                        {questions.map((question) => {
                            const choices = choicesFor(question);
                            const value = answers[question.key] ?? "";
                            return (
                                <View
                                    key={question.key}
                                    style={[
                                        styles.item,
                                        {borderBottomColor: `${text}14`},
                                    ]}
                                >
                                    <Text
                                        style={[styles.question, {color: text}]}
                                    >
                                        {question.question}
                                    </Text>
                                    {question.companies.length > 0 && (
                                        <Text
                                            style={[
                                                styles.note,
                                                {color: `${text}77`},
                                            ]}
                                        >
                                            {`Asked by ${question.companies.slice(0, 3).join(", ")}${
                                                question.companies.length > 3
                                                    ? ` and ${question.companies.length - 3} more`
                                                    : ""
                                            }`}
                                        </Text>
                                    )}
                                    {choices.length > 0 ? (
                                        <View style={styles.chips}>
                                            {choices.map((choice) => {
                                                const selected =
                                                    value === choice;
                                                return (
                                                    <TouchableOpacity
                                                        key={choice}
                                                        accessibilityRole="radio"
                                                        accessibilityState={{
                                                            selected,
                                                        }}
                                                        onPress={() =>
                                                            set(
                                                                question.key,
                                                                choice
                                                            )
                                                        }
                                                        style={[
                                                            styles.chip,
                                                            {
                                                                borderColor:
                                                                    selected
                                                                        ? accent
                                                                        : `${text}33`,
                                                                backgroundColor:
                                                                    selected
                                                                        ? `${accent}14`
                                                                        : "transparent",
                                                            },
                                                        ]}
                                                    >
                                                        <Text
                                                            style={[
                                                                styles.chipText,
                                                                {
                                                                    color: selected
                                                                        ? accent
                                                                        : text,
                                                                },
                                                            ]}
                                                        >
                                                            {choice}
                                                        </Text>
                                                    </TouchableOpacity>
                                                );
                                            })}
                                        </View>
                                    ) : (
                                        <TextInput
                                            accessibilityLabel={
                                                question.question
                                            }
                                            value={value}
                                            onChangeText={(next) =>
                                                set(question.key, next)
                                            }
                                            placeholder={
                                                PLACEHOLDER[question.topic] ??
                                                "Your answer"
                                            }
                                            placeholderTextColor={`${text}55`}
                                            multiline={
                                                question.kind === "textarea"
                                            }
                                            style={[
                                                styles.input,
                                                {
                                                    color: text,
                                                    borderColor: `${text}33`,
                                                },
                                                question.kind === "textarea" &&
                                                    styles.multiline,
                                            ]}
                                        />
                                    )}
                                </View>
                            );
                        })}
                    </ScrollView>

                    <View style={styles.footer}>
                        <TouchableOpacity
                            accessibilityRole="button"
                            onPress={onClose}
                            style={styles.later}
                        >
                            <Text
                                style={[styles.laterText, {color: `${text}99`}]}
                            >
                                Later
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            accessibilityRole="button"
                            disabled={answered === 0}
                            onPress={() => onSave(answers)}
                            style={[
                                styles.save,
                                {
                                    backgroundColor:
                                        answered === 0 ? `${text}22` : accent,
                                },
                            ]}
                        >
                            <Text style={styles.saveText}>
                                {answered === 0
                                    ? "Answer to send"
                                    : answered === questions.length
                                      ? "Save and send"
                                      : `Save ${answered} and send what's ready`}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
};

const styles = StyleSheet.create({
    backdrop: {
        flex: 1,
        justifyContent: "flex-end",
        backgroundColor: "rgba(15, 23, 42, 0.45)",
    },
    sheet: {
        maxHeight: "88%",
        borderTopLeftRadius: 18,
        borderTopRightRadius: 18,
        paddingHorizontal: SPACING[4],
        paddingTop: SPACING[4],
        paddingBottom: SPACING[5],
    },
    title: {fontSize: 18, fontFamily: FONT_FAMILY.LATO_BOLD},
    note: {
        fontSize: 12,
        fontFamily: FONT_FAMILY.LATO_REGULAR,
        marginTop: SPACING[1],
        lineHeight: 17,
    },
    list: {marginTop: SPACING[3]},
    item: {
        paddingVertical: SPACING[3],
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    question: {fontSize: 14, fontFamily: FONT_FAMILY.LATO_BOLD, lineHeight: 19},
    chips: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: SPACING[2],
        marginTop: SPACING[2],
    },
    chip: {
        borderWidth: 1,
        borderRadius: 16,
        paddingHorizontal: SPACING[3],
        paddingVertical: 6,
    },
    chipText: {fontSize: 13, fontFamily: FONT_FAMILY.LATO_REGULAR},
    input: {
        borderWidth: 1,
        borderRadius: 10,
        paddingHorizontal: SPACING[3],
        paddingVertical: SPACING[2],
        marginTop: SPACING[2],
        fontSize: 14,
        fontFamily: FONT_FAMILY.LATO_REGULAR,
    },
    multiline: {minHeight: 84, textAlignVertical: "top"},
    footer: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "flex-end",
        gap: SPACING[3],
        marginTop: SPACING[3],
    },
    later: {paddingHorizontal: SPACING[2], paddingVertical: SPACING[2]},
    laterText: {fontSize: 14, fontFamily: FONT_FAMILY.LATO_BOLD},
    save: {
        borderRadius: 12,
        paddingHorizontal: SPACING[4],
        paddingVertical: 10,
    },
    saveText: {
        color: "#ffffff",
        fontSize: 14,
        fontFamily: FONT_FAMILY.LATO_BOLD,
    },
});
