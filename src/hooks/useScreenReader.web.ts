/**
 * Browsers don't say whether a screen reader runs, and react-native-web
 * answers "yes" every time, which would skip everything meant for sight.
 * On the web, what screen readers need comes from labels instead.
 */
export const useScreenReader = (): boolean => false;
