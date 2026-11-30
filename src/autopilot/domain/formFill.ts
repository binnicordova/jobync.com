import type {CandidateProfile} from "@/models/user";
import {chooseOption} from "./answerMemory";

/** A form control as the page scan reports it. */
export type FormField = {
    /** Set by the scan on the element (data-jobync-field). */
    readonly id: string;
    readonly kind:
        | "text"
        | "email"
        | "tel"
        | "url"
        | "textarea"
        | "file"
        | "select"
        | "checkbox"
        | "radio"
        | "other";
    /** Visible label, aria-label or placeholder, whichever the page gave. */
    readonly label: string;
    readonly name: string;
    readonly required: boolean;
    /** The choices a select or a group of radios/checkboxes offers. */
    readonly options?: readonly string[];
    /** Holds an answer now (unknown for custom dropdowns: counted as yes). */
    readonly answered?: boolean;
    /** The form marks it wrong: aria-invalid, or an error message beside it. */
    readonly invalid?: boolean;
};

export type DocumentKind = "resume" | "cover-letter";

export type FillStep =
    /** Type this text. */
    | {readonly id: string; readonly value: string}
    /** Attach this document. */
    | {readonly id: string; readonly file: DocumentKind}
    /** Pick the option with this label (select, radio or checkbox group). */
    | {readonly id: string; readonly choose: string}
    /** Tick a single checkbox (a consent the person gave once). */
    | {readonly id: string; readonly check: true};

export type FillPlan = {
    readonly steps: readonly FillStep[];
    /** Required fields nothing in the resume can truthfully answer. */
    readonly unanswered: readonly FormField[];
    /** Optional fields the resume doesn't answer; filled only from memory. */
    readonly optional?: readonly FormField[];
};

/** Everything the autopilot may put in a form, all from the user's own resume. */
export type ApplicantFacts = {
    readonly firstName: string;
    readonly lastName: string;
    readonly fullName: string;
    readonly email: string;
    readonly phone: string;
    readonly location: string;
    readonly linkedin: string;
    readonly github: string;
    readonly website: string;
    readonly currentCompany: string;
    readonly currentTitle: string;
    readonly coverLetterText: string;
};

/** A location a form can use: a city or a country, not a preference. */
export const isPlace = (location: string): boolean =>
    location.trim().length > 1 &&
    !/\b(relocat\w*|open to|remote|anywhere|flexible|willing)\b/i.test(
        location
    );

/** Canadian area codes: +1 numbers from these are Canada, the rest the US. */
const CANADA_AREA = new Set([
    "204",
    "226",
    "236",
    "249",
    "250",
    "263",
    "289",
    "306",
    "343",
    "354",
    "365",
    "367",
    "382",
    "403",
    "416",
    "418",
    "428",
    "431",
    "437",
    "438",
    "450",
    "468",
    "474",
    "506",
    "514",
    "519",
    "548",
    "579",
    "581",
    "584",
    "587",
    "604",
    "613",
    "639",
    "647",
    "672",
    "683",
    "705",
    "709",
    "742",
    "753",
    "778",
    "780",
    "782",
    "807",
    "819",
    "825",
    "867",
    "873",
    "879",
    "902",
    "905",
]);

/**
 * The phone-number country picker ("Canada +1", "Peru +51"): the entry for
 * the phone's own country code, and for +1 the area code's country.
 */
export const phoneCountryOption = (
    phone: string,
    options: readonly string[]
): string | null => {
    const raw = phone.replace(/[^\d+]/g, "");
    if (!raw.startsWith("+")) return null;
    const digits = raw.slice(1);
    // The longest country code the number starts with ("+51" before "+5").
    const coded = options
        .map((option) => ({
            option,
            code: option.match(/\+\s?(\d{1,4})\b/)?.[1] ?? "",
        }))
        .filter((item) => item.code && digits.startsWith(item.code))
        .sort((a, b) => b.code.length - a.code.length);
    if (coded.length === 0) return null;
    const code = coded[0].code;
    const same = coded
        .filter((item) => item.code === code)
        .map((item) => item.option);
    if (code === "1") {
        const area = digits.slice(1, 4);
        const country = CANADA_AREA.has(area) ? /canada/i : /united states/i;
        return same.find((option) => country.test(option)) ?? null;
    }
    return same[0];
};

const firstMatch = (text: string, pattern: RegExp) =>
    text.match(pattern)?.[0]?.replace(/[.,;)]+$/, "") ?? "";

const withScheme = (url: string) =>
    !url || /^https?:\/\//i.test(url) ? url : `https://${url}`;

/** Splits the name the way forms expect: first word, then the rest. */
export const splitName = (fullName: string) => {
    const parts = fullName.trim().split(/\s+/).filter(Boolean);
    return {
        firstName: parts[0] ?? "",
        lastName: parts.slice(1).join(" "),
    };
};

export const applicantFacts = (
    profile: CandidateProfile,
    resumeText: string,
    coverLetterText: string
): ApplicantFacts => {
    const linkedin = firstMatch(
        resumeText,
        /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[\w%-]+\/?/i
    );
    const github = firstMatch(
        resumeText,
        /(?:https?:\/\/)?github\.com\/[\w-]+\/?(?![\w/])/i
    );
    const website = firstMatch(
        resumeText,
        /https?:\/\/(?!(?:[\w-]+\.)?(?:linkedin|github)\.com)[\w-]+(?:\.[\w-]+)+[^\s]*/i
    );
    return {
        ...splitName(profile.fullName),
        fullName: profile.fullName.trim(),
        email: profile.email.trim(),
        phone: profile.phone.trim(),
        // "Open to relocation" is a preference, not a place to type.
        location: isPlace(profile.location) ? profile.location.trim() : "",
        linkedin: withScheme(linkedin),
        github: withScheme(github),
        website,
        currentCompany: (profile.currentCompany ?? "").trim(),
        currentTitle: (profile.currentTitle ?? "").trim(),
        coverLetterText: coverLetterText.trim(),
    };
};

const normalize = (field: FormField) =>
    `${field.label} ${field.name}`
        .toLowerCase()
        .replace(/[_\-[\]]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();

type Rule = {
    readonly test: RegExp;
    readonly kinds?: readonly FormField["kind"][];
    /** A value to type, or for file rules the document to attach. */
    readonly pick: (facts: ApplicantFacts, field: FormField) => string | null;
    readonly file?: boolean;
    /** The pick is already one of the field's own options. */
    readonly exact?: boolean;
};

const TEXTUAL: FormField["kind"][] = [
    "text",
    "email",
    "tel",
    "url",
    "textarea",
];

/**
 * Label rules, most specific first. Only facts from the resume are ever
 * written; anything else (work authorization, salary, demographics, "why
 * us") is left for the person.
 */
const RULES: readonly Rule[] = [
    {
        test: /\b(resume|cv|curriculum)\b/,
        kinds: ["file"],
        pick: () => "resume",
        file: true,
    },
    {
        test: /\bcover\s*letter\b/,
        kinds: ["file"],
        pick: () => "cover-letter",
        file: true,
    },
    {
        test: /\bcover\s*letter\b|\badditional information\b|^comments\b|\bcomments\s*$/,
        kinds: ["textarea"],
        pick: (facts) => facts.coverLetterText || null,
    },
    {
        test: /\b(first|given)\s*name\b|\bfirstname\b|\bfname\b/,
        kinds: TEXTUAL,
        pick: (f) => f.firstName || null,
    },
    {
        test: /\b(last|family)\s*name\b|\bsurname\b|\blastname\b|\blname\b/,
        kinds: TEXTUAL,
        pick: (f) => f.lastName || null,
    },
    {
        test: /\bpreferred\s*(first\s*)?name\b/,
        kinds: TEXTUAL,
        pick: (f) => f.firstName || null,
    },
    {test: /\be-?mail\b/, kinds: TEXTUAL, pick: (f) => f.email || null},
    {
        test: /\b(phone|mobile|telephone|cell)\b/,
        kinds: TEXTUAL,
        pick: (f) => f.phone || null,
    },
    {
        test: /\blinked\s*in\b/,
        kinds: TEXTUAL,
        pick: (f) => f.linkedin || null,
    },
    {test: /\bgit\s*hub\b/, kinds: TEXTUAL, pick: (f) => f.github || null},
    {
        // Their own site, not an employer's in a history row.
        test: /^(?!.*\b(company|employer)\b).*\b(website|portfolio|personal site)\b/,
        kinds: TEXTUAL,
        // A required website field takes the best link the resume has.
        pick: (f, field) =>
            f.website ||
            (field.required ? f.github || f.linkedin || null : null),
    },
    {
        // "Company name" in a work-history row, not the person's name.
        test: /\bcurrent\s*(company|employer)\b|^(company|employer)(\s*name)?\b(?!\s*(website|url|size|email|phone|address))|^org\b|\borganization\b/,
        kinds: ["text"],
        pick: (f) => f.currentCompany || null,
    },
    {
        test: /\bcurrent\s*(title|role|position)\b/,
        kinds: ["text"],
        pick: (f) => f.currentTitle || null,
    },
    {
        // The phone's own country picker ("Canada +1"), next to "Phone".
        test: /^country\b|\bphone country\b|\bcountry code\b/,
        kinds: ["select"],
        pick: (f, field) =>
            (field.options ?? []).some((option) => /\+\s?\d/.test(option))
                ? phoneCountryOption(f.phone, field.options ?? [])
                : null,
        exact: true,
    },
    {
        // "Country", "Country of residence": the last part of "Lima, Peru".
        test: /^country\b|\bcountry of residence\b|\bcountry you live in\b/,
        kinds: ["text", "select"],
        pick: (f) => placePart(f.location, "country"),
    },
    {
        test: /\bcity\b/,
        kinds: ["text", "select"],
        pick: (f) => placePart(f.location, "city"),
    },
    {
        test: /\b(current\s*)?location\b|\bwhere (are|do) you (currently )?(based|located|live)\b/,
        kinds: ["text", "select"],
        pick: (f) => f.location || null,
    },
    {
        // Their name, never a company's, a school's or a referee's.
        test: /^(?!.*\b(company|employer|school|university|institution|reference|referee|manager|recruiter|emergency)\b).*\b(full\s*)?name\b/,
        kinds: ["text"],
        pick: (f) => f.fullName || null,
    },
];

/** "Lima, Peru" → city "Lima", country "Peru". */
export const placePart = (
    location: string,
    part: "city" | "country"
): string | null => {
    const parts = location
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    if (parts.length === 0) return null;
    return part === "city" ? parts[0] : parts[parts.length - 1];
};

/** The list entry naming a place the profile states: the city, else the country. */
export const chooseLocation = (
    location: string,
    options: readonly string[]
): string | null => {
    if (options.length === 0) return null;
    const parts = location
        .split(/[,/|-]/)
        .map((part) => part.trim())
        .filter((part) => part.length > 1);
    for (const part of [location, ...parts.reverse()]) {
        const exact = chooseOption(part, options);
        if (exact) return exact;
    }
    return null;
};

/**
 * Decides what goes in each field. Pure: the page scan supplies the fields,
 * the page script carries out the plan, and this function holds the rules.
 */
export const planFill = (
    fields: readonly FormField[],
    facts: ApplicantFacts
): FillPlan => {
    const steps: FillStep[] = [];
    const unanswered: FormField[] = [];
    const optional: FormField[] = [];
    let resumeAttached = false;

    for (const field of fields) {
        const label = normalize(field);
        const rule = RULES.find(
            (candidate) =>
                (!candidate.kinds || candidate.kinds.includes(field.kind)) &&
                candidate.test.test(label)
        );
        const picked = rule?.pick(facts, field) ?? null;

        if (rule?.file && picked) {
            if (picked === "resume" && resumeAttached) continue;
            if (picked === "resume") resumeAttached = true;
            steps.push({id: field.id, file: picked as DocumentKind});
            continue;
        }
        if (picked && rule?.exact) {
            steps.push({id: field.id, choose: picked});
            continue;
        }
        if (picked && field.kind === "select") {
            // A place on a list: "Lima, Peru" picks "Peru". A list that loads
            // as you type (a city search) gets the words to search for.
            const options = field.options ?? [];
            const choice =
                options.length > 0 ? chooseLocation(picked, options) : picked;
            if (choice) {
                steps.push({id: field.id, choose: choice});
                continue;
            }
        } else if (picked) {
            steps.push({id: field.id, value: picked});
            continue;
        }
        if (field.required) unanswered.push(field);
        else if (field.kind !== "file") optional.push(field);
    }

    // Unlabeled uploads: the first is the resume, the second the cover
    // letter (Greenhouse's and Lever's order).
    const fileInputs = fields.filter((field) => field.kind === "file");
    const attached = new Set(steps.map((step) => step.id));
    if (fileInputs.length >= 2 && !resumeAttached) {
        const [first, second] = fileInputs.filter(
            (field) => !attached.has(field.id)
        );
        if (first) {
            steps.push({id: first.id, file: "resume"});
            resumeAttached = true;
        }
        if (
            second &&
            !steps.some(
                (step) => "file" in step && step.file === "cover-letter"
            )
        ) {
            steps.push({id: second.id, file: "cover-letter"});
        }
        for (const id of [first?.id, second?.id]) {
            const index = unanswered.findIndex((field) => field.id === id);
            if (index >= 0) unanswered.splice(index, 1);
        }
    }
    // A form with one unlabeled file input is the resume upload.
    const files = fields.filter((field) => field.kind === "file");
    if (
        !resumeAttached &&
        files.length === 1 &&
        !steps.some((s) => s.id === files[0].id)
    ) {
        steps.push({id: files[0].id, file: "resume"});
        const index = unanswered.findIndex((field) => field.id === files[0].id);
        if (index >= 0) unanswered.splice(index, 1);
    }

    return {steps, unanswered, optional};
};
