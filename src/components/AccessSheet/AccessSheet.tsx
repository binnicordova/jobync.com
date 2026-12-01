import {StyleSheet, Text} from "react-native";
import {PUP_NAME} from "@/companion/domain/tuning";
import {Button} from "@/components/Button/Button";
import {PupPerch, perchRoom} from "@/components/Pup/PupPerch";
import {Sheet} from "@/components/Sheet/Sheet";
import {LABEL, theme} from "@/theme/colors";
import {SPACING} from "@/theme/spacing";
import {TYPE} from "@/theme/type";

type Props = {
    visible: boolean;
    onAllow: () => void;
    onLater: () => void;
};

/**
 * Aroo asks, once and before Android's own screen, for the one access he
 * needs to finish applications by himself: reading the security code an
 * employer emails after Send. Why first, then the system's switch.
 */
export const AccessSheet = ({visible, onAllow, onLater}: Props) => {
    const {text} = theme();
    return (
        <Sheet
            visible={visible}
            onClose={onLater}
            headroom={perchRoom()}
            footer={
                <>
                    <Button variant="plain" title="Not now" onPress={onLater} />
                    <Button
                        title="Allow"
                        style={styles.allow}
                        onPress={onAllow}
                    />
                </>
            }
        >
            <PupPerch
                pose="beg"
                label={`${PUP_NAME} asks to read security codes and employer replies.`}
            />
            <Text
                accessibilityRole="header"
                style={[TYPE.title3, {color: text}]}
            >
                {`Let ${PUP_NAME} read job mail`}
            </Text>
            <Text style={[styles.note, {color: LABEL.secondary}]}>
                {`Some employers email a code after you apply. ${PUP_NAME} reads it from the notification and finishes on his own, and reads their replies to learn which jobs answer you. Only codes and job mail, only on this phone.`}
            </Text>
            <Text style={[styles.step, {color: LABEL.secondary}]}>
                Next, turn on Aroo in the list.
            </Text>
        </Sheet>
    );
};

const styles = StyleSheet.create({
    note: {...TYPE.subheadline, marginTop: SPACING[2]},
    step: {...TYPE.footnote, marginTop: SPACING[2]},
    allow: {alignSelf: "auto", minWidth: 120},
});
