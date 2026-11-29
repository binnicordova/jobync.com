import type {LanguageModelPort} from "../domain/LanguageModelPort";
import {FirebaseHybridWebModel} from "./firebase/FirebaseHybridWebModel";

/** Web: Firebase AI Logic's own hybrid mode with Gemini Nano in Chrome. */
export const createOnDeviceModel = (): LanguageModelPort | null =>
    new FirebaseHybridWebModel();
