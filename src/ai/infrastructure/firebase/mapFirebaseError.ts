import {AIError, AIErrorCode} from "firebase/ai";
import {AiError} from "../../domain/errors";
import type {InferenceSource} from "../../domain/InferenceSource";

/** Translates Firebase AI Logic failures into the domain's error vocabulary. */
export const mapFirebaseError = (
    error: unknown,
    source: InferenceSource
): AiError => {
    if (error instanceof AiError) return error;
    if (error instanceof Error && error.name === "AbortError") {
        return new AiError("aborted", "Request was cancelled", {
            source,
            cause: error,
        });
    }
    if (!(error instanceof AIError)) {
        return new AiError("failed", String(error), {source, cause: error});
    }

    const status = error.customErrorData?.status;
    if (status === 429) {
        return new AiError("rate-limited", error.message, {
            source,
            cause: error,
        });
    }
    switch (error.code) {
        case AIErrorCode.API_NOT_ENABLED:
        case AIErrorCode.NO_API_KEY:
        case AIErrorCode.NO_APP_ID:
        case AIErrorCode.NO_PROJECT_ID:
            return new AiError("not-configured", error.message, {
                source,
                cause: error,
            });
        case AIErrorCode.UNSUPPORTED:
            return new AiError("unavailable", error.message, {
                source,
                cause: error,
            });
        case AIErrorCode.RESPONSE_ERROR:
            return new AiError("refused", error.message, {
                source,
                cause: error,
            });
        default:
            return new AiError("failed", error.message, {source, cause: error});
    }
};
