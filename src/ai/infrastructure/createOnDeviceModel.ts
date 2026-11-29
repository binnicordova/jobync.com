import type {LanguageModelPort} from "../domain/LanguageModelPort";
import {FirebaseHybridNativeModel} from "./native/FirebaseHybridNativeModel";

/**
 * iOS and Android: Firebase AI Logic's own hybrid SDKs through the local
 * firebase-hybrid module (Apple Foundation Models on iOS, Gemini Nano on
 * Android). Web has its own file.
 */
export const createOnDeviceModel = (): LanguageModelPort | null =>
    new FirebaseHybridNativeModel();
