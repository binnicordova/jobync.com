import {requireOptionalNativeModule} from "expo";

export type NativeCodeNotification = {
    app: string;
    title: string;
    text: string;
    postedAt: number;
};

type VerificationCodesNativeModule = {
    hasAccess(): boolean;
    openAccessSettings(): void;
    recent(sinceMs: number): NativeCodeNotification[];
};

/**
 * Android only. Null on iOS and the web, where apps can't read other apps'
 * notifications; there the person pastes the code instead.
 */
export const VerificationCodes =
    requireOptionalNativeModule<VerificationCodesNativeModule>(
        "VerificationCodes"
    );
