import {StyleSheet, Text, TouchableOpacity, View} from "react-native";
import type {Application} from "@/autopilot/domain/application";
import {situationOf, waitsOnPerson} from "@/autopilot/domain/situation";
import {
    HANDOFF_SHORT,
    REPLY_LABEL,
    SITUATION_DISPLAY,
} from "@/components/situationDisplay";
import {LABEL, theme} from "@/theme/colors";
import {SPACING} from "@/theme/spacing";
import {TYPE} from "@/theme/type";

type Props = {
    application: Application;
    onPress: (application: Application) => void;
};

/**
 * One posting he handled: the role, the company and its match, and where it
 * stands as a coloured dot and a word. Why it waits shows only when it does,
 * in a few words; the full sentence is read out to screen readers.
 */
export const ApplicationRow = ({application, onPress}: Props) => {
    const {text} = theme();
    const situation = situationOf(application);
    const status = SITUATION_DISPLAY[situation];
    const waits = waitsOnPerson(situation) || situation === "rehearsed";
    const reason =
        waits && application.handoff
            ? HANDOFF_SHORT[application.handoff.reason]
            : null;
    return (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={[
                `${application.posting.title} at ${application.posting.company}`,
                status.label,
                application.reply
                    ? `Employer replied: ${REPLY_LABEL[application.reply.kind]}`
                    : null,
                application.handoff?.detail,
                application.suspiciousLines
                    ? "Lines aimed at AI were removed before judging."
                    : null,
            ]
                .filter(Boolean)
                .join(". ")}
            onPress={() => onPress(application)}
            style={[styles.item, {borderBottomColor: LABEL.separator}]}
        >
            <View style={styles.itemText}>
                <Text numberOfLines={1} style={[TYPE.headline, {color: text}]}>
                    {application.posting.title}
                </Text>
                <Text
                    numberOfLines={1}
                    style={[TYPE.subheadline, {color: LABEL.secondary}]}
                >
                    {[
                        application.posting.company,
                        application.matchPercentage !== undefined
                            ? `${application.matchPercentage}%`
                            : null,
                        application.reply
                            ? REPLY_LABEL[application.reply.kind]
                            : null,
                    ]
                        .filter(Boolean)
                        .join(" · ")}
                </Text>
                {reason ? (
                    <Text
                        numberOfLines={1}
                        style={[TYPE.footnote, {color: LABEL.secondary}]}
                    >
                        {reason}
                    </Text>
                ) : null}
            </View>
            <View style={styles.status}>
                <View style={[styles.dot, {backgroundColor: status.color}]} />
                <Text style={[TYPE.footnote, {color: LABEL.secondary}]}>
                    {status.label}
                </Text>
            </View>
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    item: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING[3],
        paddingVertical: SPACING[3],
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    itemText: {flex: 1, gap: 2},
    status: {flexDirection: "row", alignItems: "center", gap: 6},
    dot: {width: 8, height: 8, borderRadius: 4},
});
