/**
 * Provenance for claims about a posting.
 *
 * A model can say "the role requires Redux" whether or not the posting does.
 * The only cheap, reliable check is the posting itself: a claim keeps its
 * quote only when those words really appear in the text the user opened.
 */

/** A claim about the posting, and the posting's own words behind it. */
export type EvidencedClaim = {
    readonly text: string;
    /** Verbatim from the posting; null when the model's quote didn't check out. */
    readonly quote: string | null;
};

const MIN_QUOTE_CHARS = 12;
const MAX_QUOTE_CHARS = 180;

const canonical = (value: string) =>
    value
        .toLocaleLowerCase()
        .replace(/[‘’‚‛]/g, "'")
        .replace(/[“”„‟]/g, '"')
        .replace(/[‐-―]/g, "-")
        .replace(/\s+/g, " ")
        .trim();

/**
 * Returns the quote when it appears in the posting (ignoring case, spacing,
 * curly quotes and dash styles), otherwise null.
 */
export const verifyQuote = (
    quote: string | null | undefined,
    posting: string
): string | null => {
    if (!quote) return null;
    const trimmed = quote
        .trim()
        .replace(/^["'“‘]|["'”’]$/g, "")
        .trim();
    if (trimmed.length < MIN_QUOTE_CHARS) return null;
    if (!canonical(posting).includes(canonical(trimmed))) return null;
    return trimmed.length > MAX_QUOTE_CHARS
        ? `${trimmed.slice(0, MAX_QUOTE_CHARS - 1)}…`
        : trimmed;
};
