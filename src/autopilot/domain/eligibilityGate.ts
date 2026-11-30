/**
 * Hard gates that run before any model sees the posting, after ai-job-search's
 * "Eligibility Gate" and "Language Gate" (04-job-evaluation.md, MIT licence,
 * https://github.com/ai-job-search-dev/ai-job-search).
 *
 * They are deterministic, so they cost nothing, run on every lead, and quote
 * the posting's exact words back to the person instead of silently dropping
 * the job: they may know something about their status the resume doesn't say.
 */

export type GateResult =
    | {readonly pass: true}
    | {
          readonly pass: false;
          readonly gate: "eligibility" | "language";
          readonly quote: string;
      };

const CITIZENSHIP: readonly RegExp[] = [
    /[^.\n]*\b(must|required to|need to) be (a|an)? ?(u\.?s\.?|us|united states|[a-z]+) (citizen|national|permanent resident)[^.\n]*/i,
    /[^.\n]*\b(citizenship|permanent residen(cy|t)) (is )?required[^.\n]*/i,
    /[^.\n]*\b(security|government|secret|ts\/sci) clearance\b[^.\n]*/i,
    /[^.\n]*\b(unable|not able|cannot|can't|do not|don't|will not|won't) (to )?(provide |offer )?(visa )?sponsor(ship)?\b[^.\n]*/i,
    /[^.\n]*\bauthori[sz]ed to work in [^.\n]* without (visa )?sponsorship[^.\n]*/i,
];

const LANGUAGES = [
    "english",
    "spanish",
    "portuguese",
    "french",
    "german",
    "italian",
    "dutch",
    "polish",
    "russian",
    "japanese",
    "korean",
    "mandarin",
    "chinese",
    "cantonese",
    "arabic",
    "hebrew",
    "turkish",
    "swedish",
    "danish",
    "norwegian",
    "finnish",
    "czech",
    "hindi",
] as const;

const LANGUAGE_REQUIREMENT = new RegExp(
    `[^.\\n]*\\b(fluen(t|cy)|native|proficien(t|cy)|business[- ]level|c1|c2)\\b[^.\\n]*\\b(${LANGUAGES.join("|")})\\b[^.\\n]*|[^.\\n]*\\b(${LANGUAGES.join("|")})\\b[^.\\n]*\\b(fluen(t|cy)|native|required|mandatory|must)\\b[^.\\n]*`,
    "gi"
);

const trimQuote = (value: string) =>
    value.trim().replace(/\s+/g, " ").slice(0, 180);

/** Countries named in the candidate's location count as places they may work. */
const mentionsHomeCountry = (sentence: string, candidateLocation: string) =>
    candidateLocation
        .toLowerCase()
        .split(/[,/]/)
        .map((part) => part.trim())
        .filter((part) => part.length > 3)
        .some((part) => sentence.toLowerCase().includes(part));

export const eligibilityGate = (
    posting: string,
    candidateLocation: string
): GateResult => {
    for (const pattern of CITIZENSHIP) {
        const match = posting.match(pattern)?.[0];
        if (match && !mentionsHomeCountry(match, candidateLocation)) {
            return {pass: false, gate: "eligibility", quote: trimQuote(match)};
        }
    }
    return {pass: true};
};

/**
 * Fails a posting that requires a language the resume never mentions. A
 * language the resume names passes here; whether the level is enough is the
 * model's (and the person's) call.
 */
export const languageGate = (
    posting: string,
    resumeText: string
): GateResult => {
    const resume = resumeText.toLowerCase();
    for (const match of posting.matchAll(LANGUAGE_REQUIREMENT)) {
        const sentence = match[0];
        const named = LANGUAGES.filter((language) =>
            new RegExp(`\\b${language}\\b`, "i").test(sentence)
        );
        // An English posting asking for English is only a FAIL when the
        // resume has no English at all; resumes written in English count.
        const missing = named.filter(
            (language) =>
                !resume.includes(language) &&
                !(
                    language === "english" &&
                    /\b(the|and|with|experience)\b/.test(resume)
                )
        );
        if (missing.length > 0) {
            return {pass: false, gate: "language", quote: trimQuote(sentence)};
        }
    }
    return {pass: true};
};
