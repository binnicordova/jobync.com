import {AiError} from "@/ai";

/** What to tell the user when an AI call fails, by cause. */
export const aiErrorMessage = (error: unknown): string => {
    if (error instanceof AiError) {
        switch (error.reason) {
            case "not-configured":
                return "AI isn't set up for this build yet.";
            case "rate-limited":
                return "Too many requests right now. Try again in a minute.";
            case "refused":
                return "The AI couldn't process this text. Try pasting it again.";
            case "unavailable":
                return "AI isn't available right now. Try again in a moment.";
        }
    }
    return "Check your connection and try again.";
};
