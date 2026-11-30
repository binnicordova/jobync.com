import {
    chooseOption,
    normalizeQuestion,
    type Topic,
    topicOf,
} from "./answerMemory";
import type {FillStep, FormField} from "./formFill";

/**
 * What nearly every application form asks and no resume says, answered once
 * at setup. These are the person's own answers and standing choices; the
 * autopilot applies them to each form's wording and options by rule, so a
 * run never stops on them.
 */
export type StandingAnswers = {
    /** Countries (see COUNTRIES) where they can work without a visa. */
    readonly workCountries: readonly string[];
    /** Anywhere else, would they need visa sponsorship? */
    readonly needsSponsorshipElsewhere: boolean | null;
    readonly salary: string;
    readonly startDate: string;
    readonly relocate: boolean | null;
    readonly onSite: boolean | null;
    readonly adult: boolean | null;
    readonly backgroundCheck: boolean | null;
    /** "Are you, or a close relative, a government official?" */
    readonly governmentTies: boolean | null;
    /** Do they hold a security clearance? */
    readonly clearance: boolean | null;
    /** Open to a job's own terms (contract type, on-call, travel)? */
    readonly openToTerms?: boolean;
    /** Voluntary gender, race, veteran and disability questions. */
    readonly demographics: "decline" | "ask";
    /** Privacy notices and acknowledgements a form requires to apply. */
    readonly notices: "accept" | "ask";
    /** Scores the resume doesn't have, when the form offers "Not applicable". */
    readonly notApplicable: "pick" | "ask";
    /** Good fits with some gaps: send at this match score or more. */
    readonly stretchFrom: number | null;
    /** When the person last saved these; until then the defaults apply. */
    readonly savedAt?: number;
};

export const EMPTY_STANDING: StandingAnswers = {
    workCountries: [],
    needsSponsorshipElsewhere: null,
    salary: "",
    startDate: "",
    relocate: null,
    onSite: null,
    adult: null,
    backgroundCheck: null,
    governmentTies: null,
    clearance: null,
    demographics: "decline",
    notices: "ask",
    notApplicable: "ask",
    stretchFrom: null,
};

/**
 * Countries forms name most, and the words that name them. Short codes match
 * only in capitals, so "about us" never reads as the United States.
 */
export const COUNTRIES: Readonly<
    Record<string, {label: string; words: RegExp}>
> = {
    us: {
        label: "United States",
        words: /\b([Uu]nited [Ss]tates|USA|[Aa]merica)\b|\bU\.S\.(A\.?)?|\bUS\b/,
    },
    ca: {
        label: "Canada",
        words: /\bcanad|\b(Toronto|Vancouver|Montr[eé]al|Ottawa|Calgary)\b/i,
    },
    uk: {
        label: "United Kingdom",
        words: /\b([Uu]nited [Kk]ingdom|U\.K\.|[Bb]ritain|[Ee]ngland|[Ll]ondon)\b|\bUK\b/,
    },
    eu: {
        label: "European Union",
        words: /\b([Ee]uropean [Uu]nion|[Ee]urope|EEA|[Ii]reland|[Ff]rance|[Nn]etherlands|[Pp]ortugal|[Ii]taly|[Pp]oland|[Bb]elgium|[Aa]ustria|[Ss]weden|[Dd]enmark|[Ff]inland|[Gg]reece|[Rr]omania|[Cc]zech|Amsterdam|Berlin|Paris|Madrid|Barcelona|Lisbon|Munich|Stockholm|Copenhagen|Warsaw|Prague|Vienna|Milan|Rome|Dublin|Brussels|Helsinki|Athens)\b|\bEU\b/,
    },
    mx: {label: "Mexico", words: /\bmexic|\b(CDMX|Guadalajara|Monterrey)\b/i},
    br: {
        label: "Brazil",
        words: /\bbrazil|\bbrasil|\bS[aã]o Paulo\b|\bRio de Janeiro\b/i,
    },
    ar: {label: "Argentina", words: /\bargentin|\bBuenos Aires\b/i},
    co: {label: "Colombia", words: /\bcolombia|\bBogot[aá]\b|\bMedell[ií]n\b/i},
    cl: {label: "Chile", words: /\bchile\b/i},
    pe: {label: "Peru", words: /\bper[uú]\b|\bLima\b/i},
    es: {label: "Spain", words: /\bspain\b|\bespa[nñ]a\b/i},
    de: {label: "Germany", words: /\bgerman/i},
    in: {
        label: "India",
        words: /\bindia\b|\b(Bengaluru|Bangalore|Hyderabad|Gurugram|Gurgaon|Pune|Mumbai|Chennai|Noida|New Delhi)\b/i,
    },
    au: {
        label: "Australia",
        words: /\baustralia|\b(Sydney|Melbourne|Brisbane)\b/i,
    },
    sg: {label: "Singapore", words: /\bsingapore\b/i},
    jp: {label: "Japan", words: /\bjapan\b|\btokyo\b/i},
    kr: {label: "South Korea", words: /\bkorea\b|\bseoul\b/i},
    cn: {label: "China", words: /\b(china|shanghai|beijing|shenzhen)\b/i},
    hk: {label: "Hong Kong", words: /\bhong kong\b/i},
    tw: {label: "Taiwan", words: /\btaiwan\b|\btaipei\b/i},
    ph: {label: "Philippines", words: /\bphilippines\b|\bmanila\b/i},
    id: {label: "Indonesia", words: /\bindonesia\b|\bjakarta\b|\bbandung\b/i},
    my: {label: "Malaysia", words: /\bmalaysia\b|\bkuala lumpur\b/i},
    th: {label: "Thailand", words: /\bthailand\b|\bbangkok\b/i},
    vn: {label: "Vietnam", words: /\bviet ?nam\b|\bho chi minh\b|\bhanoi\b/i},
    il: {label: "Israel", words: /\bisrael\b|\btel aviv\b/i},
    ae: {
        label: "United Arab Emirates",
        words: /\bunited arab emirates\b|\bdubai\b|\babu dhabi\b|\bUAE\b/i,
    },
    ch: {
        label: "Switzerland",
        words: /\bswitzerland\b|\bz[uü]rich\b|\bgeneva\b/i,
    },
    no: {label: "Norway", words: /\bnorway\b|\boslo\b/i},
    nz: {label: "New Zealand", words: /\bnew zealand\b|\bauckland\b/i},
    za: {
        label: "South Africa",
        words: /\bsouth africa\b|\bcape town\b|\bjohannesburg\b/i,
    },
    ng: {label: "Nigeria", words: /\bnigeria\b|\blagos\b/i},
    ke: {label: "Kenya", words: /\bkenya\b|\bnairobi\b/i},
    eg: {label: "Egypt", words: /\begypt\b|\bcairo\b/i},
    tr: {label: "Turkey", words: /\bturkey\b|\bt[uü]rkiye\b|\bistanbul\b/i},
    ua: {label: "Ukraine", words: /\bukraine\b|\bkyiv\b/i},
    uy: {label: "Uruguay", words: /\buruguay\b|\bmontevideo\b/i},
    cr: {label: "Costa Rica", words: /\bcosta rica\b/i},
    ec: {label: "Ecuador", words: /\becuador\b|\bquito\b/i},
    pk: {label: "Pakistan", words: /\bpakistan\b|\bkarachi\b|\blahore\b/i},
};

const US_STATE =
    /,\s*(A[KLRZ]|C[AOT]|D[CE]|FL|GA|HI|I[ADLN]|K[SY]|LA|M[ADEINOST]|N[CDEHJMVY]|O[HKR]|PA|RI|S[CD]|T[NX]|UT|V[AT]|W[AIVY])\b/;

const US_CITY =
    /\b(New York|NYC|San Francisco|Bay Area|Seattle|Austin|Boston|Chicago|Los Angeles|Denver|Atlanta|Miami|Washington,? DC|Palo Alto|Mountain View)\b/i;

/** The country a question or a posting location names, if any. */
export const countryIn = (text: string): string | null => {
    for (const [code, country] of Object.entries(COUNTRIES)) {
        if (country.words.test(text)) return code;
    }
    return US_STATE.test(text) || US_CITY.test(text) ? "us" : null;
};

/** The country in the person's own location ("Lima, Peru" → "pe"). */
export const homeCountry = (location: string) => countryIn(location);

export type StandingContext = {
    /** Where the posting is, for "the country where this role is located". */
    readonly postingLocation: string;
    /** The posting's text, for the salary range it states. */
    readonly postingText?: string;
    /** Their name, typed where a form asks them to sign a certification. */
    readonly fullName?: string;
};

const YES = ["Yes", "Yes, I am", "I am"];
const NO = ["No", "No, I am not", "I am not"];

const yesNo = (value: boolean) => (value ? YES[0] : NO[0]);

const DECLINE_OPTION =
    /\bdecline\b|\bprefer not\b|\bnot (to )?(say|disclose|answer|specify|wish)\b|\bdon'?t wish\b|\bchoose not\b/i;
const NOT_APPLICABLE_OPTION =
    /\bnot applicable\b|\bn\/?a\b|\bdid not take\b|\bdo not recall\b|\bdon'?t recall\b|\bnone\b/i;
const ACKNOWLEDGE_OPTION =
    /\b(acknowledg\w*|confirm\w*|i agree|agree|accept\w*|i understand|i consent|consent|yes)\b/i;

const DEMOGRAPHIC: ReadonlySet<Topic> = new Set([
    "gender",
    "race",
    "veteran",
    "disability",
]);

/** A truthful answer to a yes/no-shaped question, fitted to the field. */
const fitAnswer = (field: FormField, answer: string): FillStep | null => {
    const options = field.options ?? [];
    if (field.kind === "checkbox" && options.length <= 1) {
        return /^y/i.test(answer) ? {id: field.id, check: true} : null;
    }
    if (options.length > 0) {
        const choice = chooseOption(answer, options);
        return choice ? {id: field.id, choose: choice} : null;
    }
    if (field.kind === "select") return {id: field.id, choose: answer};
    return {id: field.id, value: answer};
};

/** The authorization answer, worded the way long-option lists say it. */
const authorizationStep = (
    field: FormField,
    authorized: boolean,
    needsSponsorship: boolean | null
): FillStep | null => {
    const options = field.options ?? [];
    if (options.length > 2) {
        // "I am authorized ... for any employer" / "I require sponsorship" / ...
        const wanted = authorized
            ? options.find(
                  (option) =>
                      /authori[sz]ed/i.test(option) &&
                      !/\bnot\b|present employer|require/i.test(option)
              )
            : options.find((option) =>
                  needsSponsorship
                      ? /require|need/i.test(option) && /sponsor/i.test(option)
                      : /\bnot authori[sz]ed\b/i.test(option)
              );
        return wanted ? {id: field.id, choose: wanted} : null;
    }
    return fitAnswer(field, yesNo(authorized));
};

/**
 * The standing answer to one form field, or null when the standing answers
 * don't settle it. Country-specific questions are answered for the country
 * they name, or the posting's country when they say "this country".
 */
export const answerStanding = (
    field: FormField,
    standing: StandingAnswers,
    context: StandingContext
): FillStep | null => {
    const question = field.label || field.name;
    const topic = topicOf(question);
    const country = countryIn(question) ?? countryIn(context.postingLocation);
    const authorizedThere = country
        ? standing.workCountries.includes(country)
        : null;

    switch (topic) {
        case "work-authorization":
            return authorizedThere === null
                ? null
                : authorizationStep(
                      field,
                      authorizedThere,
                      standing.needsSponsorshipElsewhere
                  );
        case "sponsorship": {
            if (authorizedThere === true) return fitAnswer(field, "No");
            if (
                authorizedThere === false &&
                standing.needsSponsorshipElsewhere !== null
            ) {
                return fitAnswer(
                    field,
                    yesNo(standing.needsSponsorshipElsewhere)
                );
            }
            return null;
        }
        case "salary": {
            const salary =
                standing.salary || salaryFromPosting(context.postingText ?? "");
            return salary ? fitAnswer(field, salary) : null;
        }
        case "start-date":
            return standing.startDate
                ? fitAnswer(field, standing.startDate)
                : null;
        case "relocation":
            return standing.relocate === null
                ? null
                : fitAnswer(field, yesNo(standing.relocate));
        case "on-site":
            return standing.onSite === null
                ? null
                : fitAnswer(field, yesNo(standing.onSite));
        case "age":
            return standing.adult === null
                ? null
                : fitAnswer(field, yesNo(standing.adult));
        case "background-check": {
            // A consent like the notices: given when the person accepts those.
            const consent =
                standing.backgroundCheck ??
                (standing.notices === "accept" ? true : null);
            return consent === null ? null : fitAnswer(field, yesNo(consent));
        }
        case "heard-about": {
            // "Were you referred by ...?": no, Jobync applied directly.
            if (
                /\breferr(al|ed)\b/i.test(question) &&
                (field.options ?? []).some((option) => /^no\b/i.test(option))
            ) {
                return fitAnswer(field, "No");
            }
            // True of every application Jobync sends: it found the posting
            // on the company's own careers page or job board.
            const options = field.options ?? [];
            const careers = options.find((option) =>
                /career|company('s)? (web)?site|company website|job board|website/i.test(
                    option
                )
            );
            if (careers) return {id: field.id, choose: careers};
            return options.length === 0 && field.kind !== "select"
                ? {id: field.id, value: "Company careers page"}
                : null;
        }
        case "consent": {
            if (standing.notices !== "accept") return null;
            const options = field.options ?? [];
            // A required choice with one option is an acknowledgement.
            if (options.length === 1) return {id: field.id, choose: options[0]};
            if (options.length > 0) {
                const yes = options.find(
                    (option) =>
                        ACKNOWLEDGE_OPTION.test(option) &&
                        !/\bnot?\b|decline/i.test(option)
                );
                return yes ? {id: field.id, choose: yes} : null;
            }
            if (field.kind === "checkbox") return {id: field.id, check: true};
            // "I certify that ... is correct": a typed signature.
            if (
                (field.kind === "text" || field.kind === "textarea") &&
                context.fullName
            ) {
                return {id: field.id, value: context.fullName};
            }
            return null;
        }
        default:
            break;
    }

    // "I understand that ...": a required pick with a single "Yes" or
    // "Confirmed" option acknowledges a notice.
    const only = field.options?.length === 1 ? field.options[0] : null;
    if (
        standing.notices === "accept" &&
        only &&
        ACKNOWLEDGE_OPTION.test(only)
    ) {
        return {id: field.id, choose: only};
    }

    const accommodation =
        /\breasonable accommodation|\baccommodations?\b.{0,40}\b(require|need)/i.test(
            question
        );
    if (DEMOGRAPHIC.has(topic) || topic === "pronouns" || accommodation) {
        if (standing.demographics !== "decline") return null;
        const decline = (field.options ?? []).find((option) =>
            DECLINE_OPTION.test(option)
        );
        return decline ? {id: field.id, choose: decline} : null;
    }

    // "Are you happy working under a B2B arrangement?", "Can you assist with
    // the on-call rotation?": the job's own terms. Applying to it says yes,
    // unless the person changed that under "Your answers".
    if (
        standing.openToTerms !== false &&
        /^(are you (happy|willing|comfortable|open|able)|would you be (happy|willing|comfortable|open|able)|can you (assist|work|commit|support|participate|join|travel|be available))\b/i.test(
            normalizeQuestion(question)
        )
    ) {
        const yes = (field.options ?? []).find((option) =>
            /^yes\b/i.test(option)
        );
        if (yes) return {id: field.id, choose: yes};
        if ((field.options ?? []).length === 0 && field.kind !== "select")
            return fitAnswer(field, "Yes");
    }
    if (/\bsecurity clearance|\bclearance\b/i.test(question)) {
        if (standing.clearance !== false) return null;
        const none = (field.options ?? []).find((option) =>
            /\bnone\b|\bno\b|not applicable|n\/a|do not have|don'?t have/i.test(
                option
            )
        );
        if (none) return {id: field.id, choose: none};
        return (field.options ?? []).length === 0
            ? fitAnswer(field, "No")
            : null;
    }
    if (
        /\b(government|public) (official|employee)\b|\bpolitically exposed\b|\bgovernment\b.{0,60}\b(role|position|interest|relative)\b/i.test(
            normalizeQuestion(question)
        )
    ) {
        return standing.governmentTies === null
            ? null
            : fitAnswer(field, yesNo(standing.governmentTies));
    }
    return null;
};

/**
 * After the resume and the models: a question with a "Not applicable / Did
 * not take" option the person allowed for scores their resume doesn't have.
 */
export const notApplicableStep = (
    field: FormField,
    standing: StandingAnswers
): FillStep | null => {
    if (standing.notApplicable !== "pick") return null;
    const option = (field.options ?? []).find((item) =>
        NOT_APPLICABLE_OPTION.test(item)
    );
    return option ? {id: field.id, choose: option} : null;
};

/** Has the person answered setup? Until then the autopilot doesn't send. */
export const isStandingComplete = (standing: StandingAnswers): boolean =>
    standing.workCountries.length > 0 &&
    standing.needsSponsorshipElsewhere !== null;

/** Fills what the standing answers settle; the rest goes on to memory. */
export const answerFromStanding = (
    fields: readonly FormField[],
    standing: StandingAnswers,
    context: StandingContext
): {steps: FillStep[]; unresolved: FormField[]} => {
    const steps: FillStep[] = [];
    const unresolved: FormField[] = [];
    for (const field of fields) {
        const step = answerStanding(field, standing, context);
        if (step) steps.push(step);
        else unresolved.push(field);
    }
    return {steps, unresolved};
};

// ── What the resume and the posting already say ─────────────────────────

const YEAR = /\b(19[5-9]\d|20[0-4]\d)\b/g;

/**
 * Standing answers the resume settles on its own, shown prefilled at setup
 * so the person only corrects what's wrong:
 * - adult: a degree, or work dates going back four years or more;
 * - government ties and security clearance: "no" unless the resume says so;
 * - start date: two weeks' notice while the latest role is current;
 * - work rights: countries the resume states a status for ("Canadian
 *   permanent resident", "authorized to work in the US").
 */
export const deriveStanding = (
    resumeText: string,
    thisYear = new Date().getFullYear()
): Partial<StandingAnswers> => {
    const text = resumeText.toLowerCase();
    const years = [...resumeText.matchAll(YEAR)].map((match) =>
        Number(match[1])
    );
    const earliest = years.length ? Math.min(...years) : thisYear;
    const adult =
        /\b(bachelor|b\.?sc|b\.?s\.|b\.?a\.|licenciatura|ingenier|engineer(ing)? degree|master|m\.?sc|phd|university|universidad)\b/.test(
            text
        ) || thisYear - earliest >= 4;
    const current =
        /\b(present|current|now|to date|actualidad|presente)\b/.test(text);

    const workCountries: string[] = [];
    const statusPattern =
        /\b(citizen(ship)?|permanent resident|green card|work permit|work visa|authori[sz]ed to work|right to work|nationality)\b[^.\n]{0,60}/gi;
    for (const match of resumeText.matchAll(statusPattern)) {
        const around = resumeText.slice(
            Math.max(0, (match.index ?? 0) - 40),
            (match.index ?? 0) + match[0].length
        );
        const code = countryIn(around);
        if (code && !workCountries.includes(code)) workCountries.push(code);
    }

    return {
        ...(adult ? {adult: true} : {}),
        governmentTies:
            /\b(government official|public official|minist(er|ry|erio)|congress|senat|gobierno|politically exposed)\b/.test(
                text
            )
                ? null
                : false,
        clearance:
            /\b(security clearance|secret clearance|top secret|ts\/sci)\b/.test(
                text
            )
                ? null
                : false,
        startDate: current ? "In 2 weeks" : "Immediately",
        ...(workCountries.length ? {workCountries} : {}),
    };
};

/** The person's answers win; what the resume settles fills the gaps. */
export const mergeStanding = (
    person: StandingAnswers,
    derived: Partial<StandingAnswers>
): StandingAnswers => {
    // Nothing saved yet: the template's "ask me" is not the person's choice.
    if (!person.savedAt) {
        return {...EMPTY_STANDING, ...derived} as StandingAnswers;
    }
    const merged = {...person} as Record<string, unknown>;
    for (const [key, value] of Object.entries(derived)) {
        const mine = merged[key];
        const empty =
            mine === null ||
            mine === "" ||
            (Array.isArray(mine) && mine.length === 0);
        if (empty) merged[key] = value;
    }
    return merged as StandingAnswers;
};

const AMOUNT =
    /([$€£]|usd|eur|gbp|cad|mxn|brl|pen)?\s?(\d{2,3}(?:[,.]\d{3})+|\d{2,3}\s?k)\b/gi;

const toNumber = (raw: string) => {
    const value = raw.toLowerCase().replace(/\s/g, "");
    if (value.endsWith("k")) return Number(value.slice(0, -1)) * 1000;
    return Number(value.replace(/[,.]/g, ""));
};

/**
 * The salary range a posting states ("$150,000 - $190,000", "USD 120k–160k"),
 * as a midpoint answer in the posting's own currency. Null when it states none.
 */
export const salaryFromPosting = (posting: string): string | null => {
    const lines = posting
        .split(/\n/)
        .filter((line) =>
            /salary|compensation|pay|range|base|\$|€|£|usd|eur/i.test(line)
        );
    for (const line of lines) {
        const amounts = [...line.matchAll(AMOUNT)]
            .map((match) => ({
                currency: match[1] ?? "",
                value: toNumber(match[2]),
            }))
            .filter((item) => item.value >= 10_000 && item.value <= 2_000_000);
        if (amounts.length >= 2) {
            const [low, high] = [amounts[0].value, amounts[1].value].sort(
                (a, b) => a - b
            );
            const middle = Math.round((low + high) / 2 / 1000) * 1000;
            const symbol = amounts[0].currency || amounts[1].currency;
            const code = /€|eur/i.test(symbol)
                ? "EUR"
                : /£|gbp/i.test(symbol)
                  ? "GBP"
                  : /cad/i.test(symbol)
                    ? "CAD"
                    : "USD";
            return `${middle.toLocaleString("en-US")} ${code} per year`;
        }
    }
    return null;
};

/**
 * Everything the autopilot needs, with no question asked up front. From the
 * resume: work rights (the country it lives in, plus any status it states),
 * age, government ties, clearance and start date. The rest are standing
 * defaults that keep applications moving and stay honest:
 * - sponsorship: needed anywhere the resume states no right to work (never
 *   claims a status the person may not have);
 * - notices and background checks: accepted, since applying is why they
 *   use Jobync;
 * - voluntary demographics: declined; scores not on the resume: "Not
 *   applicable" when the form offers it;
 * - relocation and on-site: open, since Jobync only applies where the
 *   search plan says they can work;
 * - good fits with gaps: sent from a 60% match (the judging model rarely
 *   scores a strong but imperfect fit above 70, so 70 sent almost nothing).
 * The person can change any of it under "Your answers", never before a run.
 */
export const defaultStanding = (
    resumeText: string,
    location: string,
    thisYear = new Date().getFullYear()
): StandingAnswers => {
    const derived = deriveStanding(resumeText, thisYear);
    const home = homeCountry(location);
    const workCountries = [
        ...new Set([...(home ? [home] : []), ...(derived.workCountries ?? [])]),
    ];
    return {
        ...EMPTY_STANDING,
        ...derived,
        workCountries,
        needsSponsorshipElsewhere: true,
        backgroundCheck: true,
        relocate: true,
        onSite: true,
        demographics: "decline",
        notices: "accept",
        notApplicable: "pick",
        stretchFrom: 60,
    };
};

const yesOrNo = (value: boolean | null, yes: string, no: string) =>
    value === null ? "" : value ? yes : no;

/**
 * The person's standing answers as plain facts, for the model's deductions:
 * everything it may state about them that no resume says. Work rights are
 * never stretched: where the facts don't give a right, the person needs
 * sponsorship.
 */
export const standingFacts = (
    standing: StandingAnswers,
    /** Where they live, when the resume says. */
    home = ""
): string => {
    const rights = standing.workCountries
        .map((code) => COUNTRIES[code]?.label ?? code)
        .join(", ");
    const elsewhere =
        standing.needsSponsorshipElsewhere === null
            ? ""
            : standing.needsSponsorshipElsewhere
              ? "needs visa sponsorship, and holds no other citizenship or work permit"
              : "needs no visa sponsorship";
    return [
        home ? `Lives in: ${home}.` : "",
        rights
            ? `Can work without a visa in: ${rights}.${elsewhere ? ` In any other country: ${elsewhere}.` : ""}`
            : elsewhere
              ? `Work rights stated: none. To work in any country: ${elsewhere}.`
              : "",
        standing.adult ? "Is over 18." : "",
        standing.clearance === false ? "Holds no security clearance." : "",
        standing.governmentTies === false
            ? "Is not, and has no close relative who is, a government official."
            : "",
        standing.startDate ? `Can start: ${standing.startDate}.` : "",
        standing.salary ? `Expected salary: ${standing.salary}.` : "",
        yesOrNo(
            standing.relocate,
            "Willing to relocate.",
            "Not willing to relocate."
        ),
        yesOrNo(
            standing.onSite,
            "Willing to work on-site or hybrid.",
            "Works remotely only."
        ),
        standing.backgroundCheck ? "Consents to a background check." : "",
        standing.notices === "accept"
            ? "Accepts the privacy notices, terms and acknowledgements an application requires."
            : "",
        standing.demographics === "decline"
            ? "Declines voluntary demographic questions (gender, race, veteran status, disability) when the form allows it."
            : "",
        "Was not referred by anyone; found the posting on the company's careers page.",
    ]
        .filter(Boolean)
        .join(" ");
};

const LATAM = new Set(["mx", "br", "ar", "co", "cl", "pe", "uy", "cr", "ec"]);
const AMERICAS = new Set([...LATAM, "us", "ca"]);

/**
 * Can the person apply where this posting is? "yes" for a country they can
 * work in or a remote region that includes it, "no" for a country they
 * can't (including "Remote - US"), "unknown" otherwise.
 */
export const reachOf = (
    location: string,
    standing: StandingAnswers,
    home: string | null
): "yes" | "no" | "unknown" => {
    const where = location.toLowerCase();
    if (/\b(anywhere|worldwide|global|international)\b/.test(where))
        return "yes";
    if (/\b(latam|latin america|south america|central america)\b/.test(where)) {
        return home && LATAM.has(home) ? "yes" : "unknown";
    }
    if (/\bamericas\b/.test(where)) {
        return home && AMERICAS.has(home) ? "yes" : "unknown";
    }
    const country = countryIn(location);
    // No country named, or no work rights stated at all: nothing says no.
    if (!country || standing.workCountries.length === 0) return "unknown";
    return standing.workCountries.includes(country) ? "yes" : "no";
};
