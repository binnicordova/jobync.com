import {useState} from "react";
import {
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import {theme} from "@/theme/colors";
import {SPACING} from "@/theme/spacing";
import {TYPE} from "@/theme/type";

type Props = {
    /** Android can read the code from notifications once allowed. */
    readerAvailable: boolean;
    readerOn: boolean;
    onAllowReading: () => void;
    onSubmit: (code: string) => void;
};

/**
 * A form waits for the security code its company just sent. The words about
 * it are the brief's; this holds only the two ways to give it.
 */
export const CodeWait = ({
    readerAvailable,
    readerOn,
    onAllowReading,
    onSubmit,
}: Props) => {
    const {text, accent} = theme();
    const [pasted, setPasted] = useState("");
    // Reading notifications is the fast way; pasting stays, for the email
    // that never notifies.
    const ready = pasted.trim().length >= 4;
    const use = () => {
        if (!ready) return;
        onSubmit(pasted.trim());
        setPasted("");
    };
    return (
        <View style={styles.box}>
            {readerAvailable && !readerOn && (
                <TouchableOpacity
                    accessibilityRole="button"
                    onPress={onAllowReading}
                    style={[styles.action, {borderColor: accent}]}
                >
                    <Text style={[styles.actionText, {color: accent}]}>
                        Read codes for me
                    </Text>
                </TouchableOpacity>
            )}
            <View style={styles.row}>
                <TextInput
                    accessibilityLabel="Security code"
                    value={pasted}
                    onChangeText={setPasted}
                    placeholder="Paste the code"
                    placeholderTextColor={`${text}55`}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    // The system offers a code that just arrived, above the keyboard.
                    textContentType="oneTimeCode"
                    autoComplete="one-time-code"
                    returnKeyType="done"
                    onSubmitEditing={use}
                    style={[
                        styles.input,
                        {color: text, borderColor: `${text}33`},
                    ]}
                />
                <TouchableOpacity
                    accessibilityRole="button"
                    disabled={!ready}
                    onPress={use}
                    style={[styles.action, {borderColor: accent}]}
                >
                    <Text style={[styles.actionText, {color: accent}]}>
                        Use code
                    </Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    box: {gap: SPACING[2], alignSelf: "stretch"},
    row: {flexDirection: "row", alignItems: "center", gap: SPACING[2]},
    input: {
        flex: 1,
        borderWidth: 1,
        borderRadius: 10,
        paddingHorizontal: SPACING[3],
        paddingVertical: 8,
        fontSize: 16,
        letterSpacing: 2,
    },
    action: {
        borderWidth: 1,
        borderRadius: 14,
        paddingHorizontal: SPACING[3],
        paddingVertical: SPACING[2],
        alignSelf: "flex-start",
    },
    actionText: {...TYPE.subheadline, fontWeight: "600"},
});
