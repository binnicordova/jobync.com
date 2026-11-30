import {ActivityIndicator, Modal, View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {Icon} from "@/components/Icon/Icon";
import {Text} from "@/components/Text/Text";
import {TouchableWrapper} from "@/components/TouchableWrapper/TouchableWrapper";
import type {ResumeSetupStep} from "@/hooks/useResumeProfileGate";
import {theme} from "@/theme/colors";
import {SHADOW} from "@/theme/shadow";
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
    "reading-pdf": "Reading your resume…",
    "building-profile": "Building your profile…",
};

export const ResumeSetupSheet = ({
    visible,
    step,
    onPickResume,
    onClose,
}: ResumeSetupSheetProps) => {
    const {accent, background, text, lightness} = theme();
    // Edge-to-edge Android draws the modal under the navigation bar.
    const {bottom: bottomInset} = useSafeAreaInsets();

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={step ? undefined : onClose}
        >
            <View style={styles.overlay}>
                <View
                    style={[
                        styles.sheet,
                        {
                            backgroundColor: background,
                            paddingBottom: SPACING[7] + bottomInset,
                            ...SHADOW.extraLarge,
                        },
                    ]}
                >
                    <View
                        style={[styles.handle, {backgroundColor: lightness}]}
                    />

                    {step ? (
                        <View style={styles.loadingContent}>
                            <ActivityIndicator size="large" color={accent} />
                            <Text style={[styles.loadingText, {color: text}]}>
                                {STEP_LABEL[step]}
                            </Text>
                        </View>
                    ) : (
                        <>
                            <View
                                style={[
                                    styles.iconContainer,
                                    {backgroundColor: lightness},
                                ]}
                            >
                                <Icon
                                    name="file-pdf-box"
                                    size={54}
                                    color={accent}
                                />
                            </View>
                            <Text style={[styles.title, {color: text}]}>
                                Add your resume
                            </Text>
                            <Text
                                style={[
                                    styles.description,
                                    {color: `${text}cc`},
                                ]}
                            >
                                Choose your resume PDF. That's all Jobync needs:
                                it finds jobs that fit it, writes each letter,
                                fills the forms and applies for you.
                            </Text>

                            <TouchableWrapper
                                accessibilityRole="button"
                                style={[
                                    styles.chooseButton,
                                    {backgroundColor: accent, ...SHADOW.medium},
                                ]}
                                onPress={onPickResume}
                            >
                                <Icon
                                    name="file-upload-outline"
                                    size={24}
                                    color="#ffffff"
                                />
                                <Text style={styles.chooseButtonText}>
                                    Choose resume PDF
                                </Text>
                            </TouchableWrapper>
                            <TouchableWrapper
                                accessibilityRole="button"
                                style={styles.notNowButton}
                                onPress={onClose}
                            >
                                <Text
                                    style={[
                                        styles.notNowText,
                                        {color: `${text}aa`},
                                    ]}
                                >
                                    Not now
                                </Text>
                            </TouchableWrapper>
                        </>
                    )}
                </View>
            </View>
        </Modal>
    );
};
