import {
    AiError,
    type HybridInferenceService,
    type InferenceRequest,
} from "@/ai";
import type {CandidateProfile} from "@/models/user";
import {remember} from "../domain/answerMemory";
import type {FormField} from "../domain/formFill";
import {answerWithModels, type QuestionContext} from "./answerQuestions";

const profile: CandidateProfile = {
    fullName: "Alex Rivera",
    email: "alex@example.com",
    phone: "",
    location: "Lima, Peru",
    professionalSummary: "Mobile engineer",
    coreSkills: ["React Native"],
    experienceHighlights: [],
    education: "",
};

const context = (
    overrides: Partial<QuestionContext> = {}
): QuestionContext => ({
    memory: {},
    profile,
    resumeText:
        "Senior Mobile Engineer 2019-2026. Spanish (native), English (C1).",
    company: "Acme",
    title: "Mobile Engineer",
    posting: "",
    coverLetter: "",
    ...overrides,
});

const field = (overrides: Partial<FormField>): FormField => ({
    id: "f1",
    kind: "text",
    label: "",
    name: "",
    required: true,
    ...overrides,
});

/** A model that answers by task; "no-device" makes device-only calls fail. */
const fakeAi = (
    answers: Partial<Record<InferenceRequest["task"], unknown>>,
    noDevice = false
) => {
    const calls: InferenceRequest[] = [];
    const ai = {
        run: async (
            request: InferenceRequest,
            parse: (value: unknown) => unknown
        ) => {
            calls.push(request);
            if (noDevice && request.routing === "on-device-only") {
                throw new AiError("unavailable", "no on-device model");
            }
            return {
                value: parse(answers[request.task]),
                source: "cloud",
                model: null,
                latencyMs: 1,
            };
        },
    } as unknown as HybridInferenceService;
    return {ai, calls};
};

describe("answering a form's questions with the models", () => {
    const years = field({
        id: "y",
        kind: "select",
        label: "How many years of experience do you have in this field?",
        options: ["0", "1-3", "4-6", "7+"],
    });
    const english = field({
        id: "e",
        kind: "select",
        label: "Do you have English proficiency?",
        options: ["Yes", "No"],
    });
    const visa = field({
        id: "v",
        kind: "select",
        label: "Will you require sponsorship?",
        options: ["Yes", "No"],
    });

    it("answers every resume fact in one call, and learns them", async () => {
        const {ai, calls} = fakeAi({
            "form-fact": {
                answers: [
                    {id: "y", answer: "7+", basis: "resume"},
                    {id: "e", answer: "Yes", basis: "resume"},
                    {id: "v", answer: "", basis: "unknown"},
                ],
            },
        });
        const result = await answerWithModels(
            [years, english, visa],
            context(),
            undefined,
            ai
        );
        expect(calls.filter((call) => call.task === "form-fact")).toHaveLength(
            1
        );
        expect(result.steps).toEqual([
            {id: "y", choose: "7+"},
            {id: "e", choose: "Yes"},
        ]);
        expect(result.learned.map((item) => item.answer)).toEqual([
            "7+",
            "Yes",
        ]);
        expect(result.open).toEqual([visa]);
    });

    it("answers what follows from the person's facts for this role, without learning it", async () => {
        const {ai, calls} = fakeAi({
            "form-fact": {
                answers: [{id: "v", answer: "Yes", basis: "facts"}],
            },
        });
        const result = await answerWithModels(
            [visa],
            context({
                facts: "Can work without a visa in: Peru. In any other country: needs visa sponsorship.",
                place: "Remote - Singapore",
            }),
            undefined,
            ai
        );
        expect(result.steps).toEqual([{id: "v", choose: "Yes"}]);
        expect(result.open).toEqual([]);
        // "Yes" holds for Singapore, not for a role in Peru: never filed.
        expect(result.learned).toEqual([]);
        const input = calls[0].cloud.input;
        expect(input).toContain("located in Remote - Singapore");
        expect(input).toContain("Can work without a visa in: Peru");
        expect(calls[0].cloud.instructions).toContain(
            "Never state a work right the facts don't give"
        );
    });

    it("keeps saved answers on the device: without a local model it asks instead", async () => {
        const {ai, calls} = fakeAi(
            {"form-fact": {answers: [{id: "v", answer: "", basis: "unknown"}]}},
            true
        );
        const memory = remember({}, "Do you need a work visa?", "No", 1);
        const result = await answerWithModels(
            [visa],
            context({memory}),
            undefined,
            ai
        );
        const memoryCall = calls.find((call) => call.task === "form-answer");
        expect(memoryCall?.routing).toBe("on-device-only");
        expect(result.open).toEqual([visa]);
    });

    it("writes about their work, and asks about their life", async () => {
        const work = field({
            id: "w",
            kind: "textarea",
            label: "In a sentence or two, how do you use AI agents in your development work?",
        });
        const life = field({
            id: "l",
            kind: "textarea",
            label: "What's a choice you've made in your life for climate reasons?",
        });
        let call = 0;
        const ai = {
            run: async (
                _request: InferenceRequest,
                parse: (value: unknown) => unknown
            ) => ({
                value: parse(
                    call++ === 0
                        ? {
                              answer: "I use agents to draft tests and review diffs.",
                              grounded: true,
                          }
                        : {answer: "", grounded: false}
                ),
                source: "on-device",
                model: null,
                latencyMs: 1,
            }),
        } as unknown as HybridInferenceService;
        const result = await answerWithModels(
            [work, life],
            context(),
            undefined,
            ai
        );
        expect(result.steps).toEqual([
            {id: "w", value: "I use agents to draft tests and review diffs."},
        ]);
        expect(result.open).toEqual([life]);
        expect(result.learned).toEqual([]);
    });
});

describe("the second brain", () => {
    it("keeps what the person said over what the model read", () => {
        const said = remember(
            {},
            "How many years of experience do you have?",
            "6",
            1,
            "person"
        );
        expect(
            remember(
                said,
                "How many years of experience do you have?",
                "7",
                2,
                "resume"
            )
        ).toBe(said);
        const read = remember(
            {},
            "How many years of experience do you have?",
            "7",
            1,
            "resume"
        );
        expect(
            remember(
                read,
                "How many years of experience do you have?",
                "6",
                2,
                "person"
            )[Object.keys(read)[0]].answer
        ).toBe("6");
    });
});
