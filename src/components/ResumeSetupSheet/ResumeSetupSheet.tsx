import {useState} from "react";
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Modal,
    Platform,
    TextInput,
    View,
} from "react-native";
import {Icon} from "@/components/Icon/Icon";
import {Text} from "@/components/Text/Text";
import {TouchableWrapper} from "@/components/TouchableWrapper/TouchableWrapper";
import {theme} from "@/theme/colors";
import {SHADOW} from "@/theme/shadow";
import {styles} from "./ResumeSetupSheet.styles";

type ResumeSetupSheetProps = {
    visible: boolean;
    isPreparing: boolean;
    onSaveResumeText: (resumeText: string) => void;
};

export const ResumeSetupSheet = ({
    visible,
    isPreparing,
    onSaveResumeText,
}: ResumeSetupSheetProps) => {
    const {accent, background, text, lightness} = theme();
    const [resumeText, setResumeText] = useState("");
    const canSave = resumeText.trim().length >= 80;

    const handleSave = () => {
        onSaveResumeText(resumeText);
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            statusBarTranslucent
        >
            <KeyboardAvoidingView
                style={styles.overlay}
                behavior={Platform.OS === "ios" ? "padding" : undefined}
                keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 0}
            >
                <View
                    style={[
                        styles.sheet,
                        {
                            backgroundColor: background,
                            ...SHADOW.extraLarge,
                        },
                    ]}
                >
                    <View
                        style={[styles.handle, {backgroundColor: lightness}]}
                    />

                    {isPreparing ? (
                        <View style={styles.loadingContent}>
                            <ActivityIndicator size="large" color={accent} />
                            <Text style={[styles.loadingText, {color: text}]}>
                                Preparing your profile...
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
                                    name="clipboard-text-outline"
                                    size={54}
                                    color={accent}
                                />
                            </View>
                            <Text style={[styles.title, {color: text}]}>
                                Paste your resume content
                            </Text>
                            <Text
                                style={[
                                    styles.description,
                                    {color: `${text}cc`},
                                ]}
                            >
                                Paste your resume text so we can personalize
                                your job analysis.
                            </Text>

                            <TextInput
                                value={resumeText}
                                onChangeText={setResumeText}
                                multiline
                                placeholder="Paste your full resume text here"
                                placeholderTextColor={`${text}66`}
                                style={[
                                    styles.resumeInput,
                                    {
                                        color: text,
                                        borderColor: lightness,
                                        backgroundColor: `${lightness}55`,
                                    },
                                ]}
                                textAlignVertical="top"
                                autoCapitalize="none"
                                autoCorrect={false}
                            />

                            <TouchableWrapper
                                style={[
                                    styles.chooseButton,
                                    {
                                        backgroundColor: accent,
                                        opacity: canSave ? 1 : 0.5,
                                        ...SHADOW.medium,
                                    },
                                ]}
                                onPress={handleSave}
                                disabled={!canSave}
                            >
                                <Icon
                                    name="content-save-outline"
                                    size={24}
                                    color="#ffffff"
                                />
                                <Text style={styles.chooseButtonText}>
                                    Save resume text
                                </Text>
                            </TouchableWrapper>
                        </>
                    )}
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
};
