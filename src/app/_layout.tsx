import {useFonts} from "expo-font";
import {Slot} from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import {StatusBar} from "expo-status-bar";
import {getDefaultStore, Provider} from "jotai";
import {useEffect} from "react";
import {View} from "react-native";
import {KeyboardProvider} from "react-native-keyboard-controller";
import {styles} from "@/styles";
import {theme} from "@/theme/colors";

SplashScreen.preventAutoHideAsync();

const FONT_SETTINGS = {
    MaterialCommunityIcons: require("../../assets/fonts/MaterialCommunityIcons.ttf"),
    LatoLight: require("../../assets/fonts/Lato-Light.ttf"),
    LatoRegular: require("../../assets/fonts/Lato-Regular.ttf"),
    LatoBold: require("../../assets/fonts/Lato-Bold.ttf"),
};

const RootLayout = () => {
    const {background} = theme();
    const [fontsLoaded, fontError] = useFonts(FONT_SETTINGS);

    useEffect(() => {
        if (fontsLoaded || fontError) {
            SplashScreen.hideAsync();
        }
    }, [fontsLoaded, fontError]);

    if (!fontsLoaded) {
        return null;
    }

    return (
        <Provider store={getDefaultStore()}>
            {/* The keyboard's every frame, for views that move with it. */}
            {/* Edge to edge already: the bars are see-through. */}
            <KeyboardProvider>
                <View style={[styles.baseLayer, {backgroundColor: background}]}>
                    {/* Jobync draws light screens only, so dark icons, even
                        when the phone is in dark mode. */}
                    <StatusBar style="dark" />
                    <Slot />
                </View>
            </KeyboardProvider>
        </Provider>
    );
};

let AppEntryPoint = RootLayout;

if (process.env.EXPO_PUBLIC_STORYBOOK_ENABLED === "true") {
    console.log("🎨 Storybook mode enabled");
    try {
        AppEntryPoint = require("../../.rnstorybook").default;
        SplashScreen.hideAsync();
    } catch (error) {
        console.warn("Storybook not available:", error);
    }
}

export default AppEntryPoint;
