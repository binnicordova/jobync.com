import {
    type AnswerMemory,
    answerFromMemory,
    chooseOption,
    questionKey,
    recall,
    remember,
    toPending,
    topicOf,
} from "./answerMemory";
import type {FormField} from "./formFill";

const field = (overrides: Partial<FormField>): FormField => ({
    id: "f1",
    kind: "text",
    label: "",
    name: "",
    required: true,
    ...overrides,
});

describe("answer memory", () => {
    it("files differently worded questions under one topic", () => {
        expect(
            topicOf("Will you now or in the future require visa sponsorship?")
        ).toBe("sponsorship");
        expect(
            topicOf(
                "Do you need sponsorship for employment visa status (e.g. H-1B)?"
            )
        ).toBe("sponsorship");
        expect(
            topicOf("Are you legally authorized to work in the United States?")
        ).toBe("work-authorization");
        expect(topicOf("What are your salary expectations?")).toBe("salary");
        expect(
            topicOf("Have you ever been previously employed by Spotify?")
        ).toBe("previously-employed");
        expect(topicOf("How did you hear about this job?")).toBe("heard-about");
        expect(topicOf("Why do you want to work at Ramp?")).toBe("essay");
        expect(topicOf("Favourite colour")).toBe("other");
    });

    it("answers a topic once for every form", () => {
        const memory = remember(
            {},
            "Do you require visa sponsorship?",
            "No",
            1
        );
        expect(
            recall(memory, "Will you now or in the future require sponsorship?")
                ?.answer
        ).toBe("No");
    });

    it("reuses a time zone given once, however the next form words it", () => {
        // Filed under its own words before time zones had a topic.
        const memory: AnswerMemory = {
            "q:what is the time zone you most commonly operate in": {
                key: "q:what is the time zone you most commonly operate in",
                question: "What is the time zone you most commonly operate in?",
                answer: "Pacific Time",
                updatedAt: 1,
            },
        };
        expect(recall(memory, "Time Zone")?.answer).toBe("Pacific Time");
        expect(questionKey("Your timezone")).toBe("time-zone");
    });

    it("reads history rows from the resume each time, never from memory", () => {
        // "Title" was a degree on the last form and is a job on this one.
        const memory = remember({}, "Title", "Certificate", 1, "resume");
        expect(
            answerFromMemory([field({label: "Title"})], memory, {
                company: "Coinbase",
                resumeText: "",
            }).steps
        ).toEqual([]);
        // A history row's start date is not when they can start.
        expect(topicOf("Start date year")).not.toBe("start-date");
        expect(topicOf("What is your earliest start date?")).toBe("start-date");
    });

    it("keeps a sponsorship answer to the place it was given for", () => {
        const question =
            "Will you require sponsorship for employment visa status now or in the future?";
        const singapore = toPending(
            field({label: question}),
            "Remote - Singapore"
        );
        const memory = remember({}, question, "No", 1, "person", singapore.key);
        expect(recall(memory, question, "Remote - Singapore")?.answer).toBe(
            "No"
        );
        // A role in Toronto is another question: never the Singapore answer.
        expect(recall(memory, question, "Toronto")).toBeNull();
        expect(
            answerFromMemory(
                [
                    field({
                        label: question,
                        kind: "select",
                        options: ["Yes", "No"],
                    }),
                ],
                memory,
                {company: "Zip", resumeText: "", place: "Toronto"}
            ).steps
        ).toEqual([]);
    });

    it("keeps employer-specific questions apart, and matches near-identical wording", () => {
        expect(questionKey("Why do you want to work at Ramp?")).not.toBe(
            questionKey("Why do you want to work at Notion?")
        );
        const memory = remember(
            {},
            "What is your favourite programming language?",
            "TypeScript",
            1
        );
        expect(
            recall(memory, "What is your favourite programming language")
                ?.answer
        ).toBe("TypeScript");
        expect(recall(memory, "What is your favourite food?")).toBeNull();
    });

    it("maps an answer to the form's own option, or refuses to guess", () => {
        expect(
            chooseOption("No", [
                "Yes, I will require sponsorship",
                "No, I will not require sponsorship",
            ])
        ).toBe("No, I will not require sponsorship");
        expect(
            chooseOption("Prefer not to say", [
                "Male",
                "Female",
                "I don't wish to answer",
            ])
        ).toBe("I don't wish to answer");
        expect(
            chooseOption("LinkedIn", [
                "Company website",
                "LinkedIn",
                "Referral",
            ])
        ).toBe("LinkedIn");
        expect(chooseOption("Maybe", ["Yes", "No"])).toBeNull();
    });
});

describe("filling from memory", () => {
    const memory: AnswerMemory = [
        ["Do you require visa sponsorship?", "No"],
        ["Do you agree to the privacy notice?", "Yes"],
        ["Gender", "Prefer not to say"],
    ].reduce(
        (acc, [question, answer]) => remember(acc, question, answer, 1),
        {} as AnswerMemory
    );
    const context = {
        company: "Spotify",
        resumeText: "Engineer at Acme Corp, 2019-2024",
    };

    it("fills choices, consents and employer questions without asking", () => {
        const result = answerFromMemory(
            [
                field({
                    id: "a",
                    kind: "select",
                    label: "Will you require sponsorship?",
                    options: ["Yes", "No"],
                }),
                field({
                    id: "b",
                    kind: "checkbox",
                    label: "I have read and agree to the privacy notice",
                }),
                field({
                    id: "c",
                    kind: "radio",
                    label: "Have you ever worked at Spotify?",
                    options: ["Yes", "No"],
                }),
                field({
                    id: "d",
                    kind: "select",
                    label: "Gender",
                    required: false,
                    options: ["Male", "Female", "Decline to self-identify"],
                }),
            ],
            memory,
            context
        );
        expect(result.steps).toEqual([
            {id: "a", choose: "No"},
            {id: "b", check: true},
            {id: "c", choose: "No"},
            {id: "d", choose: "Decline to self-identify"},
        ]);
        expect(result.unresolved).toEqual([]);
    });

    it("says yes to having worked somewhere only when the resume shows it", () => {
        const result = answerFromMemory(
            [
                field({
                    id: "c",
                    kind: "radio",
                    label: "Have you previously worked at Acme Corp?",
                    options: ["Yes", "No"],
                }),
            ],
            {},
            {...context, company: "Acme Corp"}
        );
        expect(result.steps).toEqual([{id: "c", choose: "Yes"}]);
    });

    it("leaves what it doesn't know for the model or the person", () => {
        const unknown = field({id: "e", label: "What is your notice period?"});
        expect(answerFromMemory([unknown], memory, context).unresolved).toEqual(
            [unknown]
        );
        expect(toPending(unknown)).toEqual({
            key: "start-date",
            question: "What is your notice period?",
            kind: "text",
            options: [],
            topic: "start-date",
        });
    });
});
