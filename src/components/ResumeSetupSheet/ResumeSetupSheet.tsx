import {useAtomValue} from "jotai";
import {Modal, Text, View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {PUP_NAME} from "@/companion/domain/tuning";
import {Button} from "@/components/Button/Button";
import {Pup} from "@/components/Pup/Pup";
import {useReducedMotion} from "@/hooks/useReducedMotion";
import type {ResumeSetupStep} from "@/hooks/useResumeProfileGate";
import {pupSeedAtom, UNSET_SEED} from "@/stores/companionStore";
import {LABEL, theme} from "@/theme/colors";
import {SPACING} from "@/theme/spacing";
import {styles} from "./ResumeSetupSheet.styles";

type ResumeSetupSheetProps = {
    visible: boolean;
    /** Work in progress after a PDF was chosen; null while waiting for one. */
    step: ResumeSetupStep;
    onPickResume: () => void;
    /** Closes the sheet without a resume (back button, Escape, "Not now"). */
    onClose: () => void;
};

const STEP_LABEL: Record<Exclude<ResumeSetupStep, null>, string> = {
    "reading-pdf": "Reading your resume",
    "building-profile": "Learning your skills",
};

export const ResumeSetupSheet = ({
    visible,
    step,
    onPickResume,
    onClose,
}: ResumeSetupSheetProps) => {
    const {background, text} = theme();
    // Edge-to-edge Android draws the modal under the system bars.
    const insets = useSafeAreaInsets();
    const still = useReducedMotion();
    const seed = useAtomValue(pupSeedAtom);

    return (
        <Modal
            visible={visible}
            animationType="fade"
            statusBarTranslucent
            onRequestClose={step ? undefined : onClose}
        >
            <View
                style={[
                    styles.screen,
                    {
                        backgroundColor: background,
                        paddingTop: insets.top + SPACING[6],
                        paddingBottom: insets.bottom + SPACING[5],
                    },
                ]}
            >
                {/* The first chapter: a trailing hound takes the person's scent before any trail. */}
                <View style={styles.scene}>
                    <Pup
                        pose={step ? "sniff-trail" : "rest"}
                        label={
                            step
                                ? `${PUP_NAME} is taking your scent from your resume.`
                                : `${PUP_NAME}, a bloodhound pup, is waiting for your resume.`
                        }
                        size={150}
                        seed={seed === UNSET_SEED ? 1 : seed}
                        still={still}
                    />
                    <Text
                        accessibilityRole="header"
                        style={[styles.title, {color: text}]}
                    >
                        {step
                            ? STEP_LABEL[step]
                            : `${PUP_NAME} applies for you`}
                    </Text>
                    {!step && (
                        <Text
                            style={[
                                styles.description,
                                {color: LABEL.secondary},
                            ]}
                        >
                            He starts from your resume.
                        </Text>
                    )}
                </View>

                {!step && (
                    <View style={styles.actions}>
                        <Button title="Add resume" onPress={onPickResume} />
                        <Button
                            variant="plain"
                            title="Not now"
                            onPress={onClose}
                        />
                    </View>
                )}
            </View>
        </Modal>
    );
};
