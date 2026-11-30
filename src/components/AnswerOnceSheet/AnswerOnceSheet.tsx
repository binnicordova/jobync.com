import {useEffect, useState} from "react";
import {
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import type {Topic} from "@/autopilot/domain/answerMemory";
import {PUP_NAME} from "@/companion/domain/tuning";
import {Button} from "@/components/Button/Button";
import {PupPerch, perchRoom} from "@/components/Pup/PupPerch";
import {Sheet, useTypedRowInView} from "@/components/Sheet/Sheet";
import type {WaitingQuestion} from "@/stores/autopilotStore";
import {LABEL, theme} from "@/theme/colors";
import {SPACING} from "@/theme/spacing";
import {TYPE} from "@/theme/type";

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
    const {text, accent} = theme();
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
    const typed = useTypedRowInView();
    const set = (key: string, value: string) =>
        setAnswers((current) => ({...current, [key]: value}));

    return (
        <Sheet
            visible={visible}
            onClose={onClose}
            headroom={perchRoom()}
            footer={
                <>
                    <Button variant="plain" title="Later" onPress={onClose} />
                    <Button
                        title="Send"
                        disabled={answered === 0}
                        style={styles.send}
                        onPress={() => onSave(answers)}
                    />
                </>
            }
        >
            <PupPerch
                pose="beg"
                label={`${PUP_NAME} begs: these answers are all he's missing.`}
            />
            <Text style={[styles.title, {color: text}]}>
                {questions.length === 1
                    ? "1 answer needed"
                    : `${questions.length} answers needed`}
            </Text>
            <Text style={[styles.note, {color: LABEL.secondary}]}>
                {`For ${waitingApplications} ${waitingApplications === 1 ? "application" : "applications"} · asked once, kept on this phone`}
            </Text>

            <ScrollView
                ref={typed.scrollRef}
                style={styles.list}
                keyboardShouldPersistTaps="handled"
            >
                {questions.map((question) => {
                    const choices = choicesFor(question);
                    const value = answers[question.key] ?? "";
                    return (
                        <View
                            key={question.key}
                            onLayout={typed.row(question.key)}
                            style={[
                                styles.item,
                                {borderBottomColor: `${text}14`},
                            ]}
                        >
                            <Text style={[styles.question, {color: text}]}>
                                {question.question}
                            </Text>
                            {question.companies.length > 0 && (
                                <Text
                                    style={[
                                        styles.note,
                                        {color: LABEL.secondary},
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
                                        const selected = value === choice;
                                        return (
                                            <TouchableOpacity
                                                key={choice}
                                                accessibilityRole="radio"
                                                accessibilityState={{
                                                    selected,
                                                }}
                                                onPress={() =>
                                                    set(question.key, choice)
                                                }
                                                style={[
                                                    styles.chip,
                                                    {
                                                        borderColor: selected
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
                                    accessibilityLabel={question.question}
                                    onFocus={typed.typingIn(question.key)}
                                    value={value}
                                    onChangeText={(next) =>
                                        set(question.key, next)
                                    }
                                    placeholder={
                                        PLACEHOLDER[question.topic] ??
                                        "Your answer"
                                    }
                                    placeholderTextColor={`${text}55`}
                                    multiline={question.kind === "textarea"}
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
        </Sheet>
    );
};

const styles = StyleSheet.create({
    title: TYPE.title3,
    note: {...TYPE.footnote, marginTop: SPACING[1]},
    // Shrinks with the sheet when the keyboard is up; scrolls instead.
    list: {marginTop: SPACING[3], flexGrow: 0, flexShrink: 1},
    item: {
        paddingVertical: SPACING[3],
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    question: TYPE.headline,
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
    chipText: TYPE.subheadline,
    input: {
        borderWidth: 1,
        borderRadius: 10,
        paddingHorizontal: SPACING[3],
        paddingVertical: SPACING[2],
        marginTop: SPACING[2],
        ...TYPE.body,
    },
    multiline: {minHeight: 84, textAlignVertical: "top"},
    send: {alignSelf: "auto", minWidth: 120},
});
