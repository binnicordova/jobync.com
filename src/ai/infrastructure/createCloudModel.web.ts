import type {LanguageModelPort} from "../domain/LanguageModelPort";
import {FirebaseCloudModel} from "./firebase/FirebaseCloudModel";

/** Web: the JS SDK, attested through reCAPTCHA. */
export const createCloudModel = (): LanguageModelPort =>
    new FirebaseCloudModel();
