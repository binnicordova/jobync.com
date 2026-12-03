import {FirebaseHybrid} from "../../../modules/firebase-hybrid";
import type {LanguageModelPort} from "../domain/LanguageModelPort";
import {FirebaseCloudModel} from "./firebase/FirebaseCloudModel";
import {FirebaseHybridNativeModel} from "./native/FirebaseHybridNativeModel";

/**
 * Android: Gemini in the cloud through the native module, whose App Check
 * passes Play Integrity in store builds. The JS SDK can only send a debug
 * token on a phone, and store builds carry none, so their cloud calls were
 * refused. Where the module isn't built (iOS for now), the JS SDK remains.
 */
export const createCloudModel = (): LanguageModelPort =>
    FirebaseHybrid
        ? new FirebaseHybridNativeModel("cloud")
        : new FirebaseCloudModel();
