import {
    ActivityIndicator,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import {Icon} from "@/components/Icon/Icon";
import {theme} from "@/theme/colors";
import {SPACING} from "@/theme/spacing";
import {TYPE} from "@/theme/type";

/** The bar's height under the status bar; the page below never resizes. */
export const PAGE_BAR = 44;

type Props = {
    /** Watching his run: the site only. Browsing: the person drives. */
    mode: "watch" | "browse";
    topInset: number;
    url: string;
    inputUrl: string;
    onChangeUrl: (url: string) => void;
    onSubmitUrl: () => void;
    loading: boolean;
    canGoBack: boolean;
    onBack: () => void;
    onReload: () => void;
    onHome: () => void;
};

const hostOf = (url: string) => {
    const match = /^[a-z]+:\/\/([^/?#]+)/i.exec(url);
    return match ? match[1].replace(/^www\./, "") : url;
};

/** Just enough browser: where the page is, and the way back to him. */
export const PageBar = ({
    mode,
    topInset,
    url,
    inputUrl,
    onChangeUrl,
    onSubmitUrl,
    loading,
    canGoBack,
    onBack,
    onReload,
    onHome,
}: Props) => {
    const {background, text, accent} = theme();
    return (
        <View
            style={[
                styles.bar,
                {
                    paddingTop: topInset,
                    height: topInset + PAGE_BAR,
                    backgroundColor: background,
                    borderBottomColor: `${text}14`,
                },
            ]}
        >
            {mode === "watch" ? (
                <View style={styles.watch}>
                    <Icon name="lock-outline" size={12} color={`${text}77`} />
                    <Text
                        numberOfLines={1}
                        style={[styles.host, {color: `${text}99`}]}
                    >
                        {hostOf(url)}
                    </Text>
                    {loading && (
                        <ActivityIndicator size="small" color={accent} />
                    )}
                </View>
            ) : (
                <>
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Back to Hubert"
                        onPress={onHome}
                        style={styles.button}
                    >
                        <Icon name="close" size={22} color={text} />
                    </TouchableOpacity>
                    {canGoBack && (
                        <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityLabel="Previous page"
                            onPress={onBack}
                            style={styles.button}
                        >
                            <Icon name="chevron-left" size={24} color={text} />
                        </TouchableOpacity>
                    )}
                    <View style={[styles.pill, {backgroundColor: `${text}0d`}]}>
                        <TextInput
                            style={[styles.input, {color: `${text}bb`}]}
                            value={inputUrl}
                            onChangeText={onChangeUrl}
                            onSubmitEditing={onSubmitUrl}
                            autoCapitalize="none"
                            autoCorrect={false}
                            keyboardType="url"
                            returnKeyType="go"
                            selectTextOnFocus
                            numberOfLines={1}
                        />
                        {loading && (
                            <ActivityIndicator size="small" color={accent} />
                        )}
                    </View>
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Reload"
                        onPress={onReload}
                        style={styles.button}
                    >
                        <Icon name="refresh" size={20} color={`${text}99`} />
                    </TouchableOpacity>
                </>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    bar: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: SPACING[2],
        borderBottomWidth: StyleSheet.hairlineWidth,
        gap: SPACING[1],
    },
    watch: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: SPACING[1],
    },
    host: {...TYPE.footnote, fontWeight: "600", maxWidth: "70%"},
    button: {padding: SPACING[2]},
    pill: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        borderRadius: 10,
        paddingHorizontal: SPACING[3],
        paddingVertical: 6,
        gap: SPACING[1],
    },
    input: {...TYPE.footnote, flex: 1, padding: 0, margin: 0},
});
