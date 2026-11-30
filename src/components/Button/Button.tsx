import {
    type PressableProps,
    type StyleProp,
    Text,
    type ViewStyle,
} from "react-native";
import {theme} from "@/theme/colors";
import {TouchableWrapper} from "../TouchableWrapper/TouchableWrapper";
import {styles} from "./Button.styles";

export type ButtonProps = Omit<PressableProps, "style"> & {
    title: string;
    /** filled: the one thing to do. plain: text only, for what can wait. */
    variant?: "filled" | "plain";
    /** Stop and other actions that end something. */
    destructive?: boolean;
    style?: StyleProp<ViewStyle>;
};

/** One button, Apple-style: a short verb, feedback the moment it's pressed. */
export const Button = ({
    title,
    variant = "filled",
    destructive = false,
    onPress,
    disabled,
    style,
    ...props
}: ButtonProps) => {
    const {accent, error} = theme();
    const tint = destructive ? error : accent;
    const filled = variant === "filled";
    return (
        <TouchableWrapper
            accessibilityRole="button"
            accessibilityState={{disabled: Boolean(disabled)}}
            {...props}
            style={[
                filled ? styles.filled : styles.plain,
                filled && {backgroundColor: tint},
                disabled && styles.disabled,
                style,
            ]}
            pressedStyle={styles.pressed}
            onPress={disabled ? undefined : onPress}
            disabled={disabled}
        >
            <Text
                numberOfLines={1}
                style={[
                    filled ? styles.filledText : styles.plainText,
                    !filled && {color: tint},
                ]}
            >
                {title}
            </Text>
        </TouchableWrapper>
    );
};
