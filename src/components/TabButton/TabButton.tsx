import type {TabTriggerSlotProps} from "expo-router/ui";
import {type ComponentRef, forwardRef, type Ref} from "react";
import {Pressable, type View} from "react-native";
import {Icon, type IconProps} from "@/components/Icon/Icon";
import {isTV} from "@/constants/platform";
import {theme} from "@/theme/colors";
import {FONT_SIZE} from "@/theme/fonts";
import {Text} from "../Text/Text";
import {styles} from "./TabButton.styles";

// expo-router's slot props carry a `ref` typed for the old class View; the
// forwarded ref below is the one that reaches Pressable.
export type TabButtonProps = Omit<TabTriggerSlotProps, "ref"> & {
    icon: IconProps["name"];
};

export const TabButton = forwardRef(
    (
        {icon, children, isFocused, ...props}: TabButtonProps,
        ref: Ref<ComponentRef<typeof View>>
    ) => {
        const localRef = ref;
        const {lightness, text, background: backgroundColor, accent} = theme();
        return (
            <Pressable
                ref={localRef}
                {...props}
                style={[
                    styles.container,
                    {
                        backgroundColor: isFocused ? accent : backgroundColor,
                    },
                ]}
                {...(isTV && {
                    tvParallaxProperties: {
                        enabled: true,
                        magnification: 1.1,
                    },
                })}
            >
                <Icon
                    name={icon}
                    color={isFocused ? lightness : text}
                    size={FONT_SIZE[4]}
                />
                <Text
                    type="label"
                    style={{color: isFocused ? lightness : text}}
                >
                    {children}
                </Text>
            </Pressable>
        );
    }
);
