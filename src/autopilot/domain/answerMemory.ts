import type {FillStep, FormField} from "./formFill";

/**
 * The person's answers to application questions, kept on the device and
 * reused for every form after the first time they're asked. Forms word the
 * same question many ways ("Will you now or in the future require
 * sponsorship?", "Do you need a visa to work here?"), so answers are filed
 * by topic, and by the question's own words when no topic fits.
 */
export type Topic =
    | "sponsorship"
    | "work-authorization"
    | "salary"
    | "start-date"
    | "relocation"
    | "on-site"
    | "previously-employed"
    | "heard-about"
    | "age"
    | "background-check"
    | "gender"
    | "race"
    | "veteran"
    | "disability"
    | "pronouns"
    | "time-zone"
    | "consent"
    | "essay"
    | "other";

const TOPICS: ReadonlyArray<[Topic, RegExp]> = [
    ["sponsorship", /\bsponsor/],
    [
        "work-authorization",
        /\b(legally )?(authori[sz]ed|eligible|entitled|permitted)\b.{0,30}\bwork\b|\bwork (permit|authori[sz]ation|visa)\b|\bright to work\b/,
    ],
    [
        "previously-employed",
        /\b(previously|ever|formerly|before)\b.{0,40}\b(employed|worked|work|contract\w*)\b|\bformer employee\b|\bworked (here|for us)\b/,
    ],
    [
        "salary",
        /\bsalary\b|\bcompensation\b|\bpay (expectation|range|requirement)|\bexpected (pay|rate)\b/,
    ],
    [
        "start-date",
        /\bstart date\b(?! (month|year|day))|\bnotice period\b|\bwhen (can|could|would) you (start|join)\b|\bavailable to start\b|\bearliest\b/,
    ],
    ["relocation", /\breloca/],
    ["on-site", /\b(on-?site|in[- ](the )?office|hybrid|commut)/],
    [
        "heard-about",
        /\bhow did you (hear|find|learn)\b|\bwhere did you (hear|find|see)\b|\breferr(al|ed)\b/,
    ],
    [
        "age",
        /\b(18|eighteen) (years|or older|\+)|\bat least 18\b|\blegal age\b/,
    ],
    [
        "background-check",
        /\bbackground (check|screening)\b|\bdrug (test|screen)/,
    ],
    ["gender", /\bgender\b|\bsex\b/],
    ["race", /\brace\b|\bethnic|\bhispanic\b|\blatin[oax]\b/],
    ["veteran", /\bveteran\b|\bmilitary\b|\barmed forces\b/],
    ["disability", /\bdisabilit/],
    ["pronouns", /\bpronoun/],
    ["time-zone", /\btime ?zone\b/],
    [
        "consent",
        /\b(i )?(consent|agree|accept|acknowledg\w*|certify|confirm)\b|\bwith your permission\b|\bi understand that\b|\bgdpr\b|\bprivacy (notice|policy)\b|\bterms\b|\bdata (processing|retention)\b/,
    ],
    [
        "essay",
        /\bwhy (do you|are you|would you|this|us|our)\b|\bwhat (excites|interests|draws|attracts|motivates) you\b|\btell us\b|\bdescribe\b|\banything else\b/,
    ],
];

/** Topics whose answer depends on the employer, not on the person alone. */
const PER_EMPLOYER: ReadonlySet<Topic> = new Set([
    "previously-employed",
    "essay",
]);

/**
 * A row of a work or education history ("Title", "Company name", "Start
 * date month"): the same words mean a job in one section and a degree in
 * the next, so the answer is read from the resume for each form, never
 * filed or reused.
 */
const HISTORY_FIELD =
    /^((job|position) )?title$|^(company|employer)( name)?$|^(start|end) (date )?(month|year|day)$|^(from|to)( date)?$|^current(ly)? (work|working) here$/;

export const isHistoryField = (question: string): boolean =>
    HISTORY_FIELD.test(normalizeQuestion(question));

export const normalizeQuestion = (question: string): string =>
    question
        .toLowerCase()
        .replace(/[’']/g, "'")
        .replace(/[^a-z0-9' ]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();

export const topicOf = (question: string): Topic => {
    const normalized = normalizeQuestion(question);
    return (
        TOPICS.find(([, pattern]) => pattern.test(normalized))?.[0] ?? "other"
    );
};

/**
 * Topics whose truthful answer depends on where the role is: "No, I don't
 * need sponsorship" for a role at home is "Yes" for one abroad. Their
 * answers are filed per place, never reused for a role somewhere else.
 */
const PER_PLACE: ReadonlySet<Topic> = new Set([
    "sponsorship",
    "work-authorization",
]);

/**
 * Where an answer is filed: its topic, or the question's own words. A
 * per-place topic is filed with the role's location as well.
 */
export const questionKey = (question: string, place = ""): string => {
    const topic = topicOf(question);
    if (PER_PLACE.has(topic)) {
        return `${topic}@${normalizeQuestion(place) || "anywhere"}`;
    }
    return topic === "other" || PER_EMPLOYER.has(topic)
        ? `q:${normalizeQuestion(question)}`
        : topic;
};

export type MemoryEntry = {
    readonly key: string;
    /** The question as it was first asked, to show the person later. */
    readonly question: string;
    readonly answer: string;
    readonly updatedAt: number;
    /** "person" when they typed it; "resume" when the model read it there. */
    readonly source?: "person" | "resume";
};

export type AnswerMemory = Readonly<Record<string, MemoryEntry>>;

export const remember = (
    memory: AnswerMemory,
    question: string,
    answer: string,
    now = Date.now(),
    source: MemoryEntry["source"] = "person",
    /** The key the question was asked under, when it was filed per place. */
    filedAs?: string
): AnswerMemory => {
    const key = filedAs ?? questionKey(question);
    // What the person said always beats what the model read.
    if (source === "resume" && memory[key] && memory[key].source !== "resume") {
        return memory;
    }
    return {
        ...memory,
        [key]: {key, question, answer: answer.trim(), updatedAt: now, source},
    };
};

const words = (value: string) =>
    new Set(
        normalizeQuestion(value)
            .split(" ")
            .filter((word) => word.length > 2)
    );

/** Share of words two questions have in common (Jaccard), 0 to 1. */
export const similarity = (a: string, b: string): number => {
    const left = words(a);
    const right = words(b);
    if (left.size === 0 || right.size === 0) return 0;
    let shared = 0;
    for (const word of left) if (right.has(word)) shared += 1;
    return shared / (left.size + right.size - shared);
};

const SIMILAR_ENOUGH = 0.75;

/** The remembered answer to this question, by topic or by near-identical words. */
export const recall = (
    memory: AnswerMemory,
    question: string,
    place = ""
): MemoryEntry | null => {
    const key = questionKey(question, place);
    if (memory[key]) return memory[key];
    if (key.includes("@")) return null;
    if (!key.startsWith("q:")) {
        // Saved before its topic existed, under the question's own words.
        const topic = topicOf(question);
        return (
            Object.values(memory)
                .filter(
                    (entry) =>
                        entry.key.startsWith("q:") &&
                        topicOf(entry.question) === topic
                )
                .sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? null
        );
    }
    let best: MemoryEntry | null = null;
    let bestScore = SIMILAR_ENOUGH;
    for (const entry of Object.values(memory)) {
        if (!entry.key.startsWith("q:")) continue;
        const score = similarity(entry.question, question);
        if (score >= bestScore) {
            best = entry;
            bestScore = score;
        }
    }
    return best;
};

const polarity = (value: string): "yes" | "no" | null => {
    const text = normalizeQuestion(value);
    if (
        /^(no|i do not|i don't|i will not|i won't|not|never|false)\b/.test(text)
    )
        return "no";
    if (/^(yes|i do|i will|i am|true|i have)\b/.test(text)) return "yes";
    return null;
};

const DECLINE =
    /\bdecline\b|\bprefer not\b|\bnot (to )?(say|disclose|answer|specify)\b|\bdon't wish\b|\bchoose not\b/;

/**
 * Maps a remembered answer to one of the form's options: same words, same
 * yes/no, a "prefer not to say", or one containing the other. Null when no
 * option clearly says the same thing; then the device model or the person
 * decides, never a guess.
 */
export const chooseOption = (
    answer: string,
    options: readonly string[]
): string | null => {
    const wanted = normalizeQuestion(answer);
    if (!wanted || options.length === 0) return null;
    const normalized = options.map((option) => ({
        option,
        text: normalizeQuestion(option),
    }));

    const exact = normalized.find((item) => item.text === wanted);
    if (exact) return exact.option;

    if (DECLINE.test(wanted)) {
        return (
            normalized.find((item) => DECLINE.test(item.text))?.option ?? null
        );
    }

    const sign = polarity(answer);
    if (sign) {
        const same = normalized.filter(
            (item) => polarity(item.option) === sign
        );
        if (same.length === 1) return same[0].option;
    }

    const containing = normalized.filter(
        (item) =>
            item.text.length >= 3 &&
            wanted.length >= 3 &&
            (item.text.includes(wanted) || wanted.includes(item.text))
    );
    return containing.length === 1 ? containing[0].option : null;
};

/** A question the autopilot needs the person to answer, once. */
export type PendingQuestion = {
    readonly key: string;
    readonly question: string;
    readonly kind: FormField["kind"];
    readonly options: readonly string[];
    readonly topic: Topic;
};

export const toPending = (field: FormField, place = ""): PendingQuestion => ({
    key: questionKey(field.label || field.name, place),
    question: field.label || field.name,
    kind: field.kind,
    options: [...(field.options ?? [])],
    topic: topicOf(field.label || field.name),
});

export type AnswerContext = {
    readonly company: string;
    readonly resumeText: string;
    /** The role's location, for answers that depend on the place. */
    readonly place?: string;
};

/** "Have you worked at Acme before?": the resume says, without asking. */
const workedThereBefore = (company: string, resumeText: string): string =>
    company.trim().length > 1 &&
    normalizeQuestion(resumeText).includes(normalizeQuestion(company))
        ? "Yes"
        : "No";

const stepFor = (field: FormField, answer: string): FillStep | null => {
    if (
        field.kind === "checkbox" &&
        !(field.options && field.options.length > 1)
    ) {
        return polarity(answer) === "yes" ? {id: field.id, check: true} : null;
    }
    if (field.options && field.options.length > 0) {
        const choice = chooseOption(answer, field.options);
        return choice ? {id: field.id, choose: choice} : null;
    }
    // A dropdown whose options couldn't be read: type to filter, then pick.
    if (field.kind === "select") return {id: field.id, choose: answer};
    if (field.kind === "file" || field.kind === "other") return null;
    return {id: field.id, value: answer};
};

export type MemoryFill = {
    readonly steps: readonly FillStep[];
    /** Fields memory couldn't settle: for the device model, then the person. */
    readonly unresolved: readonly FormField[];
};

/**
 * Fills what memory and the resume already answer. Pure and deterministic:
 * the same memory gives the same form every time.
 */
export const answerFromMemory = (
    fields: readonly FormField[],
    memory: AnswerMemory,
    context: AnswerContext
): MemoryFill => {
    const steps: FillStep[] = [];
    const unresolved: FormField[] = [];
    for (const field of fields) {
        const question = field.label || field.name;
        const topic = topicOf(question);
        const answer =
            topic === "previously-employed"
                ? workedThereBefore(context.company, context.resumeText)
                : isHistoryField(question)
                  ? undefined
                  : recall(memory, question, context.place)?.answer;
        const step = answer ? stepFor(field, answer) : null;
        if (step) steps.push(step);
        else unresolved.push(field);
    }
    return {steps, unresolved};
};

/** Free-text questions about this employer, written fresh for each one. */
export const isEssay = (field: FormField) =>
    field.kind === "textarea" && topicOf(field.label || field.name) === "essay";
