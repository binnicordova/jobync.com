import AsyncStorage from "@react-native-async-storage/async-storage";
import {Platform} from "react-native";

const handleError = (operation: string, key: string, error: unknown): never => {
    console.error(`Storage ${operation} failed for key "${key}":`, error);
    throw error;
};

interface JotaiStorage {
    getItem: <T>(key: string, initialValue: T) => Promise<T>;
    setItem: <T>(key: string, newValue: T) => Promise<void>;
    removeItem: (key: string) => Promise<void>;
}

/**
 * The web build renders on the server first (web.output: "server"), where
 * there is no window or localStorage. There, storage is empty and writes are
 * ignored; the browser loads the real values when it hydrates.
 */
const isServerRender = Platform.OS === "web" && typeof window === "undefined";

export const storage: JotaiStorage = {
    getItem: <T>(key: string, defaultValue: T): Promise<T> =>
        isServerRender
            ? Promise.resolve(defaultValue)
            : AsyncStorage.getItem(key)
                  .then((value) =>
                      value ? (JSON.parse(value) as T) : defaultValue
                  )
                  .catch((error) => handleError("getItem", key, error)),

    setItem: <T>(key: string, value: T): Promise<void> =>
        isServerRender
            ? Promise.resolve()
            : AsyncStorage.setItem(key, JSON.stringify(value)).catch((error) =>
                  handleError("setItem", key, error)
              ),

    removeItem: (key: string): Promise<void> =>
        isServerRender
            ? Promise.resolve()
            : AsyncStorage.removeItem(key).catch((error) =>
                  handleError("removeItem", key, error)
              ),
};
