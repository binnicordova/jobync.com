/** Small, pure normalizers shared by the career use cases. */

export const collapseWhitespace = (value: string) =>
    value.replace(/\s+/g, " ").trim();

export const toText = (value: unknown, fallback = ""): string =>
    typeof value === "string" && value.trim() ? value.trim() : fallback;

export const toTextList = (value: unknown, max = 12): string[] =>
    Array.isArray(value)
        ? value
              .filter((item): item is string => typeof item === "string")
              .map((item) => item.trim())
              .filter(Boolean)
              .slice(0, max)
        : [];

export const uniqueCaseInsensitive = (items: string[], max = 40): string[] => {
    const seen = new Set<string>();
    const output: string[] = [];
    for (const raw of items) {
        const item = raw.trim();
        const key = item.toLocaleLowerCase();
        if (!item || seen.has(key)) continue;
        seen.add(key);
        output.push(item);
        if (output.length >= max) break;
    }
    return output;
};

const normalizeForMatch = (value: string) =>
    value
        .toLocaleLowerCase()
        .replace(/[^a-z0-9+#]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();

/** Whether `text` mentions `term`, ignoring case and punctuation. */
export const mentions = (text: string, term: string): boolean => {
    const haystack = normalizeForMatch(text);
    const needle = normalizeForMatch(term);
    return Boolean(haystack && needle && haystack.includes(needle));
};
