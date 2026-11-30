import {useEffect, useState} from "react";
import {
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import {
    COUNTRIES,
    type StandingAnswers,
} from "@/autopilot/domain/standingAnswers";
import {PUP_NAME} from "@/companion/domain/tuning";
import {Button} from "@/components/Button/Button";
import {PupPerch, perchRoom} from "@/components/Pup/PupPerch";
import {Sheet, useTypedRowInView} from "@/components/Sheet/Sheet";
import {LABEL, theme} from "@/theme/colors";
import {SPACING} from "@/theme/spacing";
import {TYPE} from "@/theme/type";

type Props = {
    visible: boolean;
    initial: StandingAnswers;
    /** The country in the resume's location, offered first. */
    homeCountry: string | null;
    onSave: (answers: StandingAnswers) => void;
    onClose: () => void;
};

type Choice<T> = {readonly label: string; readonly value: T};

const YES_NO: readonly Choice<boolean>[] = [
    {label: "Yes", value: true},
    {label: "No", value: false},
];

const START: readonly string[] = [
    "Immediately",
    "In 2 weeks",
    "In 1 month",
    "In 2 months",
];

const COMMON = ["us", "ca", "uk", "eu", "mx", "br", "es"];

/**
 * The questions almost every application form asks and no resume answers,
 * asked once, right after the resume and before the first run. With these
 * the autopilot fills forms on its own instead of stopping on each one.
 */
export const SetupAnswersSheet = ({
    visible,
    initial,
    homeCountry,
    onSave,
    onClose,
}: Props) => {
    const {text, accent} = theme();
    // Keep the buttons above Android\'s navigation bar and the iPhone home bar.
    const [draft, setDraft] = useState<StandingAnswers>(initial);

    useEffect(() => {
        if (!visible) return;
        setDraft(
            initial.workCountries.length === 0 && homeCountry
                ? {...initial, workCountries: [homeCountry]}
                : initial
        );
    }, [visible, initial, homeCountry]);

    const set = <K extends keyof StandingAnswers>(
        key: K,
        value: StandingAnswers[K]
    ) => setDraft((current) => ({...current, [key]: value}));

    const countries = [
        ...new Set([...(homeCountry ? [homeCountry] : []), ...COMMON]),
    ];
    const toggleCountry = (code: string) =>
        set(
            "workCountries",
            draft.workCountries.includes(code)
                ? draft.workCountries.filter((item) => item !== code)
                : [...draft.workCountries, code]
        );

    const chips = <T,>(
        choices: readonly Choice<T>[],
        selected: T,
        onPick: (value: T) => void
    ) => (
        <View style={styles.chips}>
            {choices.map((choice) => {
                const on = choice.value === selected;
                return (
                    <TouchableOpacity
                        key={choice.label}
                        accessibilityRole="radio"
                        accessibilityState={{selected: on}}
                        onPress={() => onPick(choice.value)}
                        style={[
                            styles.chip,
                            {
                                borderColor: on ? accent : `${text}33`,
                                backgroundColor: on
                                    ? `${accent}14`
                                    : "transparent",
                            },
                        ]}
                    >
                        <Text
                            style={[
                                styles.chipText,
                                {color: on ? accent : text},
                            ]}
                        >
                            {choice.label}
                        </Text>
                    </TouchableOpacity>
                );
            })}
        </View>
    );

    const typed = useTypedRowInView();
    const row = (title: string, body: React.ReactNode, note?: string) => (
        <View
            onLayout={typed.row(title)}
            style={[styles.item, {borderBottomColor: `${text}14`}]}
        >
            <Text style={[styles.question, {color: text}]}>{title}</Text>
            {note ? (
                <Text style={[styles.note, {color: LABEL.secondary}]}>
                    {note}
                </Text>
            ) : null}
            {body}
        </View>
    );

    return (
        <Sheet
            visible={visible}
            onClose={onClose}
            headroom={perchRoom(72)}
            footer={
                <>
                    <Button variant="plain" title="Later" onPress={onClose} />
                    <Button
                        title="Save"
                        style={styles.save}
                        onPress={() => onSave(draft)}
                    />
                </>
            }
        >
            <PupPerch
                pose="rest"
                size={72}
                label={`${PUP_NAME} sits by the answers he fills in for you.`}
            />
            <Text style={[styles.title, {color: text}]}>Your answers</Text>
            <Text style={[styles.note, {color: LABEL.secondary}]}>
                Filled in from your resume. Change anything.
            </Text>

            <ScrollView
                ref={typed.scrollRef}
                style={styles.list}
                keyboardShouldPersistTaps="handled"
            >
                {row(
                    "Where can you work without a visa?",
                    <View style={styles.chips}>
                        {countries.map((code) => {
                            const on = draft.workCountries.includes(code);
                            return (
                                <TouchableOpacity
                                    key={code}
                                    accessibilityRole="checkbox"
                                    accessibilityState={{checked: on}}
                                    onPress={() => toggleCountry(code)}
                                    style={[
                                        styles.chip,
                                        {
                                            borderColor: on
                                                ? accent
                                                : `${text}33`,
                                            backgroundColor: on
                                                ? `${accent}14`
                                                : "transparent",
                                        },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.chipText,
                                            {color: on ? accent : text},
                                        ]}
                                    >
                                        {COUNTRIES[code]?.label ?? code}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>,
                    "Pick every one that applies."
                )}
                {row(
                    "Anywhere else, would you need visa sponsorship?",
                    chips(YES_NO, draft.needsSponsorshipElsewhere, (value) =>
                        set("needsSponsorshipElsewhere", value)
                    )
                )}
                {row(
                    "What salary do you ask for?",
                    <TextInput
                        accessibilityLabel="Salary you ask for"
                        onFocus={typed.typingIn("What salary do you ask for?")}
                        value={draft.salary}
                        onChangeText={(value) => set("salary", value)}
                        placeholder="Amount, currency, per year"
                        placeholderTextColor={`${text}55`}
                        style={[
                            styles.input,
                            {color: text, borderColor: `${text}33`},
                        ]}
                    />
                )}
                {row(
                    "When could you start?",
                    chips(
                        START.map((label) => ({label, value: label})),
                        draft.startDate,
                        (value) => set("startDate", value)
                    )
                )}
                {row(
                    "Open to relocating?",
                    chips(YES_NO, draft.relocate, (value) =>
                        set("relocate", value)
                    )
                )}
                {row(
                    "Open to on-site or hybrid work?",
                    chips(YES_NO, draft.onSite, (value) => set("onSite", value))
                )}
                {row(
                    "Are you 18 or older?",
                    chips(YES_NO, draft.adult, (value) => set("adult", value))
                )}
                {row(
                    "OK with a background check?",
                    chips(YES_NO, draft.backgroundCheck, (value) =>
                        set("backgroundCheck", value)
                    )
                )}
                {row(
                    "Are you, or a close relative, a government official?",
                    chips(YES_NO, draft.governmentTies, (value) =>
                        set("governmentTies", value)
                    )
                )}
                {row(
                    "Voluntary questions (gender, race, veteran, disability)",
                    chips(
                        [
                            {
                                label: "Decline to answer",
                                value: "decline" as const,
                            },
                            {label: "Ask me", value: "ask" as const},
                        ],
                        draft.demographics,
                        (value) => set("demographics", value)
                    )
                )}
                {row(
                    "Privacy notices a form requires",
                    chips(
                        [
                            {
                                label: "Accept for me",
                                value: "accept" as const,
                            },
                            {label: "Ask me", value: "ask" as const},
                        ],
                        draft.notices,
                        (value) => set("notices", value)
                    ),
                    "Some US employers include an arbitration agreement here."
                )}
                {row(
                    "Scores your resume doesn't list (GPA, SAT)",
                    chips(
                        [
                            {
                                label: "Answer “Not applicable”",
                                value: "pick" as const,
                            },
                            {label: "Ask me", value: "ask" as const},
                        ],
                        draft.notApplicable,
                        (value) => set("notApplicable", value)
                    ),
                    "Only when the form offers that option."
                )}
                {row(
                    "Good fits with some gaps",
                    chips(
                        [
                            {
                                label: "Send at 70%+ match",
                                value: 70 as number | null,
                            },
                            {
                                label: "Send at 60%+",
                                value: 60 as number | null,
                            },
                            {
                                label: "Ask me",
                                value: null as number | null,
                            },
                        ],
                        draft.stretchFrom,
                        (value) => set("stretchFrom", value)
                    )
                )}
            </ScrollView>
        </Sheet>
    );
};

const styles = StyleSheet.create({
    title: TYPE.title3,
    note: {...TYPE.footnote, marginTop: SPACING[1]},
    // Shrinks with the sheet when the keyboard is up; scrolls instead.
    list: {marginTop: SPACING[2], flexGrow: 0, flexShrink: 1},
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
    save: {alignSelf: "auto", minWidth: 120},
});
