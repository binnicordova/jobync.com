import {isTV} from "@/constants/platform";
import {initBackgroundFetch} from "./hooks/useBackgroundFetch";
import {initFetchUpdate} from "./hooks/useUpdates";

if (!isTV) {
    initBackgroundFetch();
    // initNotification();
}
initFetchUpdate();

import "expo-router/entry";
