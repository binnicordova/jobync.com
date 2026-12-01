import {useMemo} from "react";
import {FlatList, StyleSheet, Text, TouchableOpacity, View} from "react-native";
import type {Application} from "@/autopilot/domain/application";
import {byAttention} from "@/autopilot/domain/situation";
import {skillsToGrow} from "@/autopilot/domain/skillsToGrow";
import {dayOf, type FirstKind} from "@/companion/domain/story";
import {PUP_NAME} from "@/companion/domain/tuning";
import {ApplicationRow} from "@/components/ApplicationRow/ApplicationRow";
import {Sheet} from "@/components/Sheet/Sheet";
import {evidenceHighlight, LABEL, theme} from "@/theme/colors";
import {SPACING} from "@/theme/spacing";
import {TYPE} from "@/theme/type";

type Chapter = {
    readonly kind: FirstKind;
    readonly at: number;
    readonly line: string;
};

type Props = {
    visible: boolean;
    chapters: readonly Chapter[];
    applications: readonly Application[];
    onOpen: (application: Application) => void;
    onClose: () => void;
};

/**
 * His log: the firsts of his time with the person, the skills recent
 * postings keep asking for (in their own words), then every posting he
 * handled, what waits on them first.
 */
export const TrailLogSheet = ({
    visible,
    chapters,
    applications,
    onOpen,
    onClose,
}: Props) => {
    const {text, accent} = theme();
    const since = chapters.find((chapter) => chapter.kind === "scent");
    const skills = useMemo(() => skillsToGrow(applications), [applications]);

    return (
        <Sheet visible={visible} onClose={onClose}>
            <View style={styles.header}>
                <View style={styles.headerText}>
                    <Text style={[styles.title, {color: text}]}>Trail log</Text>
                    {since && (
                        <Text style={[styles.meta, {color: LABEL.secondary}]}>
                            {`With ${PUP_NAME} since ${dayOf(since.at)}`}
                        </Text>
                    )}
                </View>
                <TouchableOpacity
                    accessibilityRole="button"
                    onPress={onClose}
                    style={styles.close}
                >
                    <Text style={[styles.closeText, {color: accent}]}>
                        Done
                    </Text>
                </TouchableOpacity>
            </View>
            <FlatList
                data={byAttention(applications)}
                keyExtractor={(item) => item.id}
                ListHeaderComponent={
                    chapters.length > 0 || skills.length > 0 ? (
                        <View style={styles.chapters}>
                            {chapters.map((chapter) => (
                                <View key={chapter.kind} style={styles.chapter}>
                                    <Text
                                        style={[
                                            styles.day,
                                            {color: LABEL.secondary},
                                        ]}
                                    >
                                        {dayOf(chapter.at)}
                                    </Text>
                                    <Text
                                        style={[
                                            styles.line,
                                            {
                                                color: text,
                                                backgroundColor:
                                                    evidenceHighlight(0.28),
                                            },
                                        ]}
                                    >
                                        {chapter.line}
                                    </Text>
                                </View>
                            ))}
                            {skills.length > 0 && (
                                <Text
                                    style={[
                                        styles.section,
                                        {color: LABEL.secondary},
                                    ]}
                                >
                                    Skills to grow
                                </Text>
                            )}
                            {skills.map((item) => (
                                <View
                                    key={item.skill}
                                    accessible
                                    accessibilityLabel={`${item.skill}, asked for by ${item.postings} recent postings: ${item.quote}`}
                                    style={styles.skill}
                                >
                                    <Text
                                        style={[
                                            styles.line,
                                            {
                                                color: text,
                                                backgroundColor:
                                                    evidenceHighlight(0.28),
                                            },
                                        ]}
                                    >
                                        {`“${item.quote}”`}
                                    </Text>
                                    <Text
                                        style={[
                                            styles.meta,
                                            {color: LABEL.secondary},
                                        ]}
                                    >
                                        {`${item.skill} · ${item.postings} postings`}
                                    </Text>
                                </View>
                            ))}
                            <Text
                                style={[
                                    styles.section,
                                    {color: LABEL.secondary},
                                ]}
                            >
                                Postings
                            </Text>
                        </View>
                    ) : undefined
                }
                ListEmptyComponent={
                    <Text style={[styles.meta, {color: LABEL.secondary}]}>
                        Nothing yet.
                    </Text>
                }
                renderItem={({item}) => (
                    <ApplicationRow
                        application={item}
                        onPress={(application) => {
                            onClose();
                            onOpen(application);
                        }}
                    />
                )}
            />
        </Sheet>
    );
};

const styles = StyleSheet.create({
    header: {
        flexDirection: "row",
        alignItems: "flex-start",
        marginBottom: SPACING[2],
    },
    headerText: {flex: 1},
    title: TYPE.title2,
    meta: {...TYPE.footnote, marginTop: 2},
    close: {paddingHorizontal: SPACING[2], paddingVertical: SPACING[1]},
    closeText: TYPE.headline,
    chapters: {gap: SPACING[2], paddingVertical: SPACING[2]},
    chapter: {flexDirection: "row", alignItems: "baseline", gap: SPACING[3]},
    day: {...TYPE.footnote, width: 52},
    line: {...TYPE.subheadline, flexShrink: 1, paddingHorizontal: 3},
    skill: {alignItems: "flex-start"},
    section: {
        ...TYPE.footnote,
        marginTop: SPACING[5],
        textTransform: "uppercase",
    },
});
