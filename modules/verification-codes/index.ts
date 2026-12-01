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
    /** Employer replies from mail apps, kept on the phone until forgotten. */
    replies?(sinceMs: number): NativeCodeNotification[];
    forgetReplies?(untilMs: number): void;
};

/**
 * Android only. Null on iOS and the web, where apps can't read other apps'
 * notifications; there the person pastes the code instead.
 */
export const VerificationCodes =
    requireOptionalNativeModule<VerificationCodesNativeModule>(
        "VerificationCodes"
    );
