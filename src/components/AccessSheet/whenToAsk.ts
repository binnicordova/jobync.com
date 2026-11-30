/**
 * When Hubert asks, once, for the access that lets him finish on his own:
 * after the resume, while nothing else is on screen and no run is going,
 * and only where the phone can grant it (Android, in a build that sends).
 */
export const shouldAskForCodes = (input: {
    readonly supported: boolean;
    readonly on: boolean;
    readonly asked: boolean;
    readonly hasProfile: boolean;
    readonly busy: boolean;
    readonly otherSheet: boolean;
}): boolean =>
    input.supported &&
    !input.on &&
    !input.asked &&
    input.hasProfile &&
    !input.busy &&
    !input.otherSheet;
