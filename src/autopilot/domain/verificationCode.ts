/**
 * Some application systems (Greenhouse among them) email a security code
 * after Submit and wait for it on the form. These rules find that code in a
 * notification the person allowed Jobync to read: an email preview, an SMS,
 * a WhatsApp message.
 */

export type CodeNotification = {
    /** The app that posted it, e.g. com.google.android.gm. */
    readonly app: string;
    readonly title: string;
    readonly text: string;
    /** Epoch ms. */
    readonly postedAt: number;
};

const CODE_WORDS =
    /\b(security|verification|confirmation|one[- ]time|access|login)?\s*(code|c[oó]digo|pin|otp|passcode)\b/i;

/** A code: 4-10 digits, or 6-10 letters and digits with at least one digit. */
const CODE_TOKEN =
    /\b(?=[A-Z0-9-]*\d)([A-Z0-9]{2,5}-[A-Z0-9]{2,5}|[A-Z0-9]{4,10})\b/g;

/** Words that look like codes but aren't (years, amounts, short numbers). */
const NOT_A_CODE = /^(19|20)\d{2}$/;

/**
 * The code in one message, or null. Prefers the token right after a code
 * word ("Your security code is 65373630"); otherwise the only code-shaped
 * token in a message that talks about a code.
 */
export const extractCode = (message: string): string | null => {
    if (!CODE_WORDS.test(message)) return null;
    const words = message.match(CODE_WORDS);
    const afterWord =
        words?.index !== undefined
            ? message.slice(words.index + words[0].length)
            : message;
    const near = [...afterWord.slice(0, 120).matchAll(CODE_TOKEN)].map(
        (match) => match[1]
    );
    const candidates = (
        near.length
            ? near
            : [...message.matchAll(CODE_TOKEN)].map((match) => match[1])
    ).filter((token) => !NOT_A_CODE.test(token) && !/^\d{1,3}$/.test(token));
    return candidates.length > 0 ? candidates[0].replace(/-/g, "") : null;
};

/**
 * The code meant for this application: the newest notification since the
 * form asked that names the employer, the application system or "your
 * application". Older or unrelated messages are never used.
 */
export const pickCode = (
    notifications: readonly CodeNotification[],
    since: number,
    hints: readonly string[]
): string | null => {
    const recent = notifications
        .filter((item) => item.postedAt >= since - 5_000)
        .sort((a, b) => b.postedAt - a.postedAt);
    const lowerHints = hints
        .map((hint) => hint.toLowerCase())
        .filter((hint) => hint.length > 2);
    const mentions = (item: CodeNotification) => {
        const text = `${item.title} ${item.text}`.toLowerCase();
        return (
            lowerHints.some((hint) => text.includes(hint)) ||
            /\bapplication|aplicaci[oó]n|postulaci[oó]n\b/.test(text)
        );
    };
    // Only a message about this application: a bank or login code that
    // arrives at the same time must never be typed into an employer's form.
    for (const item of recent.filter(mentions)) {
        const code = extractCode(`${item.title}\n${item.text}`);
        if (code) return code;
    }
    return null;
};
