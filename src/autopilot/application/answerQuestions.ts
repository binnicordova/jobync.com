import {
    type HybridInferenceService,
    hybridInference,
    type InferenceSource,
    type ObjectJsonSchema,
    type Prompt,
} from "@/ai";
import {toText} from "@/career/domain/text";
import type {CandidateProfile} from "@/models/user";
import {
    type AnswerMemory,
    chooseOption,
    isHistoryField,
    topicOf,
} from "../domain/answerMemory";
import type {FillStep, FormField} from "../domain/formFill";

export type QuestionContext = {
    readonly memory: AnswerMemory;
    readonly profile: CandidateProfile;
    readonly resumeText: string;
    readonly company: string;
    readonly title: string;
    readonly posting: string;
    readonly coverLetter: string;
    /** What the run already knows (work rights, age...), for deductions. */
    readonly facts?: string;
    /** Where the role is, as the posting says ("Remote - Singapore"). */
    readonly place?: string;
};

/** An answer worth keeping, so the next form that asks gets it for free. */
export type LearnedAnswer = {
    readonly question: string;
    readonly answer: string;
};

export type ModelAnswers = {
    readonly steps: readonly FillStep[];
    /** Questions the models couldn't settle: for the person, once. */
    readonly open: readonly FormField[];
    /** Where answers were made, for the activity line. */
    readonly sources: readonly InferenceSource[];
    /** Resume facts the model found, remembered on the device. */
    readonly learned: readonly LearnedAnswer[];
};

const questionOf = (field: FormField) => field.label || field.name;

/** A free-text question about the person's work, answered in their voice. */
const isWritten = (field: FormField) =>
    field.kind === "textarea" &&
    ["essay", "other"].includes(topicOf(questionOf(field)));

/** Turns a model's answer into a fill step, or null when it doesn't fit. */
const stepFrom = (field: FormField, answer: string): FillStep | null => {
    const options = field.options ?? [];
    if (options.length > 0) {
        const choice = chooseOption(answer, options);
        return choice && options.includes(choice)
            ? {id: field.id, choose: choice}
            : null;
    }
    if (field.kind === "checkbox") {
        return /^yes\b/i.test(answer) ? {id: field.id, check: true} : null;
    }
    if (field.kind === "select") return {id: field.id, choose: answer};
    if (field.kind === "file" || field.kind === "other") return null;
    return {id: field.id, value: answer};
};

const profileLines = (profile: CandidateProfile) =>
    [
        profile.currentTitle &&
            `Current role: ${profile.currentTitle}${profile.currentCompany ? ` at ${profile.currentCompany}` : ""}`,
        profile.location && `Location: ${profile.location}`,
        profile.professionalSummary &&
            `Summary: ${profile.professionalSummary}`,
        profile.coreSkills.length && `Skills: ${profile.coreSkills.join(", ")}`,
        profile.experienceHighlights.length &&
            `Experience: ${profile.experienceHighlights.join(" | ")}`,
        profile.education && `Education: ${profile.education}`,
    ]
        .filter(Boolean)
        .join("\n");

// ── 1. Resume facts: one call per form ────────────────────────────────────

const FACTS_SCHEMA = {
    type: "object",
    additionalProperties: false,
    required: ["answers"],
    properties: {
        answers: {
            type: "array",
            items: {
                type: "object",
                additionalProperties: false,
                required: ["id", "answer", "basis"],
                properties: {
                    id: {type: "string"},
                    answer: {type: "string"},
                    basis: {
                        type: "string",
                        enum: ["facts", "resume", "unknown"],
                    },
                },
            },
        },
    },
} as const satisfies ObjectJsonSchema;

/**
 * The agent's brief for the questions on one form. Its job is to get the
 * application sent without the person, so it answers everything the
 * person's own facts and resume settle, including what follows from them,
 * and leaves only what would mean inventing something about them.
 */
const FACTS_INSTRUCTIONS = `You are Jobync's application agent. You answer the questions on one job application on the person's behalf, so it can be sent without them. Return JSON only: {"answers": [{"id", "answer", "basis"}]}, one entry per question.

Two sources, both true:
- Known facts: the person's own standing answers (where they can work, sponsorship, location, start date, salary, relocation, consents). Apply them to each question's wording and to this role's country.
- The resume.

basis "facts" when the known facts settle the question, including what follows from them:
- Sponsorship and work authorization for the country the question names, else the role's country (from its location, else from what the posting says about where the job is). Never state a work right the facts don't give: when they don't settle that country, answer as someone who needs sponsorship there and isn't authorized.
- "Yes" to consents, acknowledgements and certifications they accept; a background check they consent to.
- Declining voluntary demographic questions when an option allows it.
- "No" to referral questions; the company's careers page or website for how they heard about the job.
- Start date, notice period, salary, relocation and on-site questions, from the facts.
basis "resume" when the resume states it or it follows directly: years of experience (count from the dates; total or in the named field), languages and level, skills and level, education, current role and employer, work history, whether they worked at a named company, the city or country they live in.
basis "unknown" with answer "" only when neither source settles it and any answer would invent a fact about the person: an ID or document number, a date of birth, a home address, references, a legal matter neither mentions (a non-compete or non-solicit agreement, a criminal record), a personal opinion or event. Never guess those.

Format: when options are listed, the answer is exactly one option, copied character for character (for years, the option that contains the number; for a place, the option naming their city, else their country). Otherwise a short answer: a number, a word, or one sentence.

Work and education history fields (title, company, school, degree, discipline, start and end month and year): fill them from the most recent entry in the resume, with basis "resume". When the resume gives only a year, use January for a start month and December for an end month; when the role is current, the end month and year are the current ones.`;

const factsPrompt = (
    fields: readonly FormField[],
    resumeText: string,
    maxResume: number,
    facts = "",
    role = "",
    posting = ""
): Prompt => ({
    instructions: FACTS_INSTRUCTIONS,
    input: `${role ? `Role: ${role}\n\n` : ""}Questions:\n${fields
        .map(
            (field) =>
                `- id: ${field.id}\n  question: ${questionOf(field)}${
                    field.options?.length
                        ? `\n  options: ${field.options.slice(0, 40).join(" | ")}`
                        : ""
                }`
        )
        .join(
            "\n"
        )}${facts ? `\n\nKnown facts about them:\n${facts}` : ""}\n\nResume:\n${resumeText.slice(0, maxResume)}${posting ? `\n\nPosting (for where the job is):\n${posting}` : ""}`,
});

/** "Senior Engineer at Coinbase, located in Remote - Singapore". */
const roleLine = (context: QuestionContext) =>
    `${context.title} at ${context.company}${context.place ? `, located in ${context.place}` : ""}`;

const answerFromResume = async (
    fields: readonly FormField[],
    context: QuestionContext,
    ai: HybridInferenceService,
    signal?: AbortSignal
) => {
    const result = await ai.run(
        {
            task: "form-fact",
            schema: FACTS_SCHEMA,
            cloud: factsPrompt(
                fields,
                context.resumeText,
                9000,
                context.facts,
                roleLine(context),
                context.posting.slice(0, 1500)
            ),
            onDevice: factsPrompt(
                fields,
                context.resumeText,
                3200,
                context.facts,
                roleLine(context),
                context.posting.slice(0, 400)
            ),
            temperature: 0,
            maxOutputTokens: 160 + fields.length * 60,
            signal,
        },
        (value) => ((value as {answers?: unknown}).answers as unknown[]) ?? []
    );
    const byId = new Map<string, {answer: string; basis: string}>();
    for (const row of result.value) {
        const item = row as {id?: unknown; answer?: unknown; basis?: unknown};
        byId.set(toText(item.id), {
            answer: toText(item.answer),
            basis: toText(item.basis),
        });
    }
    return {byId, source: result.source};
};

const ESTIMATE_SCHEMA = {
    type: "object",
    additionalProperties: false,
    required: ["answer"],
    properties: {answer: {type: "string"}},
} as const satisfies ObjectJsonSchema;

// ── 2. Saved answers in other words: device only ──────────────────────────

const MEMORY_SCHEMA = {
    type: "object",
    additionalProperties: false,
    required: ["answer", "basis"],
    properties: {
        answer: {type: "string"},
        basis: {type: "string", enum: ["memory", "unknown"]},
    },
} as const satisfies ObjectJsonSchema;

const MEMORY_INSTRUCTIONS = `A job application asks a question. The person already answered similar questions; decide whether one of their saved answers settles this one. Return JSON only.

basis "memory" when a saved answer clearly answers this question, otherwise "unknown" with answer "". If options are listed, copy exactly one option. Never guess.`;

const savedAnswers = (memory: AnswerMemory) =>
    Object.values(memory)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 20)
        .map((entry) => `- Q: ${entry.question}\n  A: ${entry.answer}`)
        .join("\n");

// ── 3. Written answers in the person's voice ──────────────────────────────

const ESSAY_SCHEMA = {
    type: "object",
    additionalProperties: false,
    required: ["answer", "grounded"],
    properties: {answer: {type: "string"}, grounded: {type: "boolean"}},
} as const satisfies ObjectJsonSchema;

const ESSAY_INSTRUCTIONS = `You answer one free-text question on a job application, in the applicant's own voice ("I"). Return JSON only: {"answer": "...", "grounded": true|false}.

grounded is true when the profile, the resume or the cover letter gives you real material for this question (their work, skills, projects, motivation for this kind of role, or why this company: tie what the posting says about the company, its product or mission to something real in their work), and for questions about how they work (practices, collaboration, communication, tools, async or remote habits): answer those with sound professional practices consistent with the resume, without claiming specific experience, employers or years it doesn't state. Questions about their private life, personal opinions or events the documents don't mention are not grounded: return grounded false and answer "".

When grounded: under 120 words, tie one or two real facts to what the question asks. Reuse the posting's hard keywords, never its informal phrases. Never add experience, employers, years or results the documents don't state. No greeting or sign-off.`;

/**
 * Use case: the questions a form asks that saved answers didn't settle.
 *
 * 1. The resume and the person's standing facts, in one call for the whole
 *    form (device first): years of experience, languages, skill levels, and
 *    what follows from their facts for this role's country (sponsorship,
 *    authorization, consents). Resume answers are learned, so the next form
 *    that asks needs no model at all.
 * 2. Saved answers in other words, by the device's model only; the person's
 *    answers never go to the cloud.
 * 3. Free-text questions about their work, written in their voice, only when
 *    the documents give real material.
 * Whatever is left would mean inventing a fact about them: asked once.
 */
export const answerWithModels = async (
    fields: readonly FormField[],
    context: QuestionContext,
    signal?: AbortSignal,
    ai: HybridInferenceService = hybridInference
): Promise<ModelAnswers> => {
    const steps: FillStep[] = [];
    const sources: InferenceSource[] = [];
    const learned: LearnedAnswer[] = [];
    let open: FormField[] = [];

    const written = fields.filter(isWritten);
    const factual = fields.filter((field) => !isWritten(field));

    // 1. Resume facts.
    if (factual.length > 0) {
        try {
            const {byId, source} = await answerFromResume(
                factual,
                context,
                ai,
                signal
            );
            for (const field of factual) {
                const found = byId.get(field.id);
                const settled =
                    found?.answer &&
                    (found.basis === "resume" || found.basis === "facts");
                const step =
                    settled && found ? stepFrom(field, found.answer) : null;
                if (step && found) {
                    steps.push(step);
                    sources.push(source);
                    // What the resume says holds for every form; what follows
                    // from the facts may depend on this role's country.
                    if (
                        found.basis === "resume" &&
                        !isHistoryField(questionOf(field))
                    ) {
                        learned.push({
                            question: questionOf(field),
                            answer: found.answer,
                        });
                    }
                } else {
                    open.push(field);
                }
            }
        } catch (error) {
            if (signal?.aborted) throw error;
            open = [...factual];
        }
    }

    // 1b. Salary with no range in the posting: a market estimate for this
    // role, level and place, which the person asked Jobync to make.
    const salaryFields = open.filter(
        (field) => topicOf(questionOf(field)) === "salary"
    );
    for (const field of salaryFields) {
        const prompt: Prompt = {
            instructions:
                'Estimate the annual base salary a candidate with this profile should ask for in this role, at market rate for the posting\'s location and seniority. Return JSON only: {"answer": "<amount> <currency> per year"}. One number, no range, rounded to thousands.',
            input: `Role: ${context.title} at ${context.company}\n\nProfile:\n${profileLines(context.profile).slice(0, 1200)}\n\nPosting:\n${context.posting.slice(0, 2500)}`,
        };
        try {
            const result = await ai.run(
                {
                    task: "form-fact",
                    schema: ESTIMATE_SCHEMA,
                    cloud: prompt,
                    onDevice: prompt,
                    temperature: 0.2,
                    maxOutputTokens: 60,
                    signal,
                },
                (value) => toText((value as {answer?: unknown}).answer)
            );
            const step = result.value ? stepFrom(field, result.value) : null;
            if (step) {
                steps.push(step);
                sources.push(result.source);
                open = open.filter((item) => item !== field);
            }
        } catch (error) {
            if (signal?.aborted) throw error;
        }
    }

    // 2. Saved answers in other words, on the device.
    const hasMemory = Object.keys(context.memory).length > 0;
    if (hasMemory && open.length > 0) {
        const stillOpen: FormField[] = [];
        for (const field of open) {
            const options = field.options ?? [];
            const prompt: Prompt = {
                instructions: MEMORY_INSTRUCTIONS,
                input: `Question: ${questionOf(field)}\n${options.length ? `Options: ${options.slice(0, 40).join(" | ")}\n` : ""}\nSaved answers:\n${savedAnswers(context.memory)}`,
            };
            try {
                const result = await ai.run(
                    {
                        task: "form-answer",
                        schema: MEMORY_SCHEMA,
                        cloud: prompt,
                        onDevice: prompt,
                        temperature: 0,
                        maxOutputTokens: 100,
                        signal,
                        routing: "on-device-only",
                    },
                    (value) => {
                        const raw = value as {
                            answer?: unknown;
                            basis?: unknown;
                        };
                        return {
                            answer: toText(raw.answer),
                            basis: toText(raw.basis),
                        };
                    }
                );
                const step =
                    result.value.basis === "memory" && result.value.answer
                        ? stepFrom(field, result.value.answer)
                        : null;
                if (step) {
                    steps.push(step);
                    sources.push(result.source);
                    continue;
                }
            } catch (error) {
                if (signal?.aborted) throw error;
                // No local model: the person answers instead of the cloud.
            }
            stillOpen.push(field);
        }
        open = stillOpen;
    }

    // 3. Written answers.
    for (const field of written) {
        const prompt: Prompt = {
            instructions: ESSAY_INSTRUCTIONS,
            input: `Question: ${questionOf(field)}\nRole: ${context.title} at ${context.company}\n\nProfile:\n${profileLines(context.profile).slice(0, 1600)}\n\nResume:\n${context.resumeText.slice(0, 1800)}\n\nTheir cover letter:\n${context.coverLetter.slice(0, 900)}\n\nPosting:\n${context.posting.slice(0, 1500)}`,
        };
        try {
            const result = await ai.run(
                {
                    task: "form-essay",
                    schema: ESSAY_SCHEMA,
                    cloud: prompt,
                    onDevice: prompt,
                    temperature: 0.4,
                    maxOutputTokens: 400,
                    signal,
                },
                (value) => {
                    const raw = value as {answer?: unknown; grounded?: unknown};
                    return {
                        answer: toText(raw.answer),
                        grounded: raw.grounded === true,
                    };
                }
            );
            if (result.value.grounded && result.value.answer) {
                steps.push({id: field.id, value: result.value.answer});
                sources.push(result.source);
                continue;
            }
        } catch (error) {
            if (signal?.aborted) throw error;
        }
        open.push(field);
    }

    return {steps, open, sources, learned};
};
