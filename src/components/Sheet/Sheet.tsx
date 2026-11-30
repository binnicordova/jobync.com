import {type ComponentRef, type ReactNode, useEffect, useRef} from "react";
import {
    type LayoutChangeEvent,
    Modal,
    Pressable,
    type ScrollView,
    StyleSheet,
    View,
    type ViewStyle,
} from "react-native";
import {
    KeyboardAvoidingView,
    KeyboardEvents,
} from "react-native-keyboard-controller";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {theme} from "@/theme/colors";
import {SPACING} from "@/theme/spacing";

type Props = {
    visible: boolean;
    onClose: () => void;
    /** Room above the sheet for what stands on its edge: Hubert's perch. */
    headroom?: number;
    children: ReactNode;
    /** The buttons under the content, right-aligned the iOS way. */
    footer?: ReactNode;
    style?: ViewStyle;
};

/**
 * For a sheet's scrolling list: once the keyboard is up and the sheet has
 * risen and shrunk, the row being typed in scrolls to the top of the list.
 * The sheet already moves with the keyboard, so the list must not try to
 * avoid it a second time.
 */
export const useTypedRowInView = () => {
    const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
    const rows = useRef<Record<string, number>>({});
    const typing = useRef<string | null>(null);
    useEffect(() => {
        const shown = KeyboardEvents.addListener("keyboardDidShow", () => {
            const y = typing.current ? rows.current[typing.current] : undefined;
            if (y !== undefined) {
                scrollRef.current?.scrollTo({y, animated: true});
            }
        });
        return () => shown.remove();
    }, []);
    return {
        scrollRef,
        /** onLayout for a row of the list. */
        row: (key: string) => (event: LayoutChangeEvent) => {
            rows.current[key] = event.nativeEvent.layout.y;
        },
        /** onFocus for the field in that row. */
        typingIn: (key: string) => () => {
            typing.current = key;
        },
    };
};

/** The dimmed page behind a sheet. */
export const SCRIM = "rgba(15, 23, 42, 0.45)";

/**
 * Every bottom sheet's frame, drawn the way iOS draws one. It rises from the
 * bottom and a tap on the dimmed page above closes it. It keeps clear of the
 * status bar, the home indicator and Android's navigation bar. The keyboard
 * pushes it up in step, frame by frame, instead of covering it, and the
 * sheet shrinks to the room left, so its content scrolls rather than hides.
 */
export const Sheet = ({
    visible,
    onClose,
    headroom = 0,
    children,
    footer,
    style,
}: Props) => {
    const {background} = theme();
    const insets = useSafeAreaInsets();
    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            statusBarTranslucent
            navigationBarTranslucent
            onRequestClose={onClose}
        >
            <KeyboardAvoidingView
                behavior="padding"
                // The sheet already pads the bottom inset; the keyboard
                // covers that strip, so it isn't counted twice.
                keyboardVerticalOffset={-insets.bottom}
                style={[
                    styles.backdrop,
                    {paddingTop: insets.top + Math.max(headroom, SPACING[6])},
                ]}
            >
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Close"
                    onPress={onClose}
                    style={StyleSheet.absoluteFill}
                />
                <View
                    style={[
                        styles.sheet,
                        style,
                        // Last, so no caller's style can put content under
                        // the home indicator or the navigation bar.
                        {
                            backgroundColor: background,
                            paddingBottom: insets.bottom + SPACING[4],
                        },
                    ]}
                >
                    {children}
                    {footer ? (
                        <View style={styles.footer}>{footer}</View>
                    ) : null}
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
};

const styles = StyleSheet.create({
    backdrop: {flex: 1, justifyContent: "flex-end", backgroundColor: SCRIM},
    sheet: {
        flexShrink: 1,
        borderTopLeftRadius: 18,
        borderTopRightRadius: 18,
        paddingHorizontal: SPACING[4],
        paddingTop: SPACING[4],
    },
    footer: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "flex-end",
        gap: SPACING[2],
        marginTop: SPACING[3],
    },
});
