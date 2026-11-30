import type {FormField} from "./formFill";
import {
    answerStanding,
    countryIn,
    EMPTY_STANDING,
    isStandingComplete,
    notApplicableStep,
    type StandingAnswers,
} from "./standingAnswers";

const field = (overrides: Partial<FormField>): FormField => ({
    id: "f",
    kind: "select",
    label: "",
    name: "",
    required: true,
    ...overrides,
});

const standing: StandingAnswers = {
    ...EMPTY_STANDING,
    workCountries: ["pe"],
    needsSponsorshipElsewhere: true,
    salary: "60,000 USD",
    adult: true,
    governmentTies: false,
    notices: "accept",
    notApplicable: "pick",
};

describe("countries in questions and postings", () => {
    it("reads the country, and never reads 'about us' as the US", () => {
        expect(countryIn("Are you authorized to work in the US?")).toBe("us");
        expect(countryIn("Hawthorne, CA")).toBe("us");
        expect(countryIn("London, UK")).toBe("uk");
        expect(countryIn("How did you hear about us?")).toBeNull();
        expect(countryIn("Lima, Peru")).toBe("pe");
    });
});

describe("standing answers on real form wording", () => {
    const usPosting = {postingLocation: "Remote - US"};

    it("answers authorization for the posting's country, in the form's own words", () => {
        const options = [
            "I am authorized to work in the United States for any employer",
            "I am authorized to work in the United States for my present employer only",
            "I require sponsorship to work in the United States",
            "I am not authorized to work in the United States",
        ];
        expect(
            answerStanding(
                field({
                    label: "Are you legally authorized to work in the United States?",
                    options,
                }),
                standing,
                usPosting
            )
        ).toEqual({
            id: "f",
            choose: "I require sponsorship to work in the United States",
        });
        expect(
            answerStanding(
                field({
                    label: "Are you legally authorized to work in the country where this position is located?",
                    options: ["Yes", "No"],
                }),
                standing,
                {postingLocation: "Lima, Peru"}
            )
        ).toEqual({id: "f", choose: "Yes"});
    });

    it("answers sponsorship only when the country is known", () => {
        const sponsor = field({
            label: "Will you require sponsorship now or in the future?",
            options: ["Yes", "No"],
        });
        expect(answerStanding(sponsor, standing, usPosting)).toEqual({
            id: "f",
            choose: "Yes",
        });
        expect(
            answerStanding(sponsor, standing, {postingLocation: "Remote"})
        ).toBeNull();
    });

    it("says how it truly found the job, declines demographics, accepts notices when allowed", () => {
        expect(
            answerStanding(
                field({
                    label: "How did you hear about this job?",
                    options: ["LinkedIn", "Careers site", "Referral"],
                }),
                standing,
                usPosting
            )
        ).toEqual({id: "f", choose: "Careers site"});
        expect(
            answerStanding(
                field({
                    label: "Gender",
                    required: false,
                    options: ["Male", "Female", "Decline to self-identify"],
                }),
                standing,
                usPosting
            )
        ).toEqual({id: "f", choose: "Decline to self-identify"});
        expect(
            answerStanding(
                field({
                    kind: "checkbox",
                    label: "Please confirm receipt of the Global Data Privacy Notice",
                }),
                standing,
                usPosting
            )
        ).toEqual({id: "f", check: true});
        expect(
            answerStanding(
                field({
                    kind: "checkbox",
                    label: "I agree to the privacy notice",
                }),
                {...standing, notices: "ask"},
                usPosting
            )
        ).toBeNull();
    });

    it("answers the attestation questions only from what the person said", () => {
        expect(
            answerStanding(
                field({
                    label: "Are you at least 18 years of age?",
                    options: ["Yes", "No"],
                }),
                standing,
                usPosting
            )
        ).toEqual({
            id: "f",
            choose: "Yes",
        });
        expect(
            answerStanding(
                field({
                    label: "Are you a current government official?",
                    options: ["Yes", "No"],
                }),
                standing,
                usPosting
            )
        ).toEqual({id: "f", choose: "No"});
        // A background check is a consent, given with the notices.
        const background = field({
            label: "OK with a background check?",
            options: ["Yes", "No"],
        });
        expect(answerStanding(background, standing, usPosting)).toEqual({
            id: "f",
            choose: "Yes",
        });
        expect(
            answerStanding(background, {...standing, notices: "ask"}, usPosting)
        ).toBeNull();
    });

    it("picks 'Not applicable' for scores only when allowed", () => {
        const gpa = field({
            label: "GPA (Undergraduate)",
            options: ["Not applicable/Do not recall", "4.0 out of 4.0"],
        });
        expect(notApplicableStep(gpa, standing)).toEqual({
            id: "f",
            choose: "Not applicable/Do not recall",
        });
        expect(
            notApplicableStep(gpa, {...standing, notApplicable: "ask"})
        ).toBeNull();
    });

    it("needs the two authorization answers before it sends anything", () => {
        expect(isStandingComplete(EMPTY_STANDING)).toBe(false);
        expect(isStandingComplete(standing)).toBe(true);
    });
});

describe("what the resume and the posting already say", () => {
    const {deriveStanding, mergeStanding, salaryFromPosting} =
        jest.requireActual(
            "./standingAnswers"
        ) as typeof import("./standingAnswers");

    it("derives age, ties, clearance, start date and stated work rights", () => {
        expect(
            deriveStanding(
                "Senior Engineer, Acme (2019 - Present). BSc Computer Science 2016. Canadian permanent resident.",
                2026
            )
        ).toEqual({
            adult: true,
            governmentTies: false,
            clearance: false,
            startDate: "In 2 weeks",
            workCountries: ["ca"],
        });
        expect(
            deriveStanding("Engineer, Acme (2018 - 2025)", 2026).startDate
        ).toBe("Immediately");
    });

    it("never overrides what the person said", () => {
        const merged = mergeStanding(
            {
                ...EMPTY_STANDING,
                workCountries: ["ca"],
                startDate: "In 1 month",
                savedAt: 1,
            },
            {workCountries: ["pe"], startDate: "Immediately", adult: true}
        );
        expect(merged.workCountries).toEqual(["ca"]);
        expect(merged.startDate).toBe("In 1 month");
        expect(merged.adult).toBe(true);
    });

    it("reads the salary range a posting states", () => {
        expect(
            salaryFromPosting(
                "The base salary range for this role is $150,000 - $190,000."
            )
        ).toBe("170,000 USD per year");
        expect(salaryFromPosting("Compensation: EUR 60k–80k")).toBe(
            "70,000 EUR per year"
        );
        expect(salaryFromPosting("Great team, 2,000 users")).toBeNull();
    });
});

describe("no questions up front", () => {
    const {defaultStanding, standingFacts} = jest.requireActual(
        "./standingAnswers"
    ) as typeof import("./standingAnswers");

    it("starts from the resume with honest defaults", () => {
        const standing = defaultStanding(
            "Senior Engineer (2019 - Present). BSc 2016.",
            "Toronto, Canada",
            2026
        );
        expect(standing.workCountries).toEqual(["ca"]);
        expect(standing.needsSponsorshipElsewhere).toBe(true);
        expect(standing.notices).toBe("accept");
        expect(standing.demographics).toBe("decline");
        expect(standing.stretchFrom).toBe(60);
        expect(standingFacts(standing)).toContain(
            "Can work without a visa in: Canada"
        );
    });

    it("answers the common questions on a US form without asking", () => {
        const standing = defaultStanding(
            "Engineer (2019 - Present). BSc 2016.",
            "Toronto, Canada",
            2026
        );
        const context = {postingLocation: "Hawthorne, CA"};
        const asked = [
            field({
                label: "Are you legally authorized to work in the United States?",
                options: ["Yes", "No"],
            }),
            field({
                label: "Will you require sponsorship now or in the future?",
                options: ["Yes", "No"],
            }),
            field({
                label: "Are you at least 18 years of age?",
                options: ["Yes", "No"],
            }),
            field({
                label: "Active Security Clearance(s)",
                options: ["Top Secret", "None"],
            }),
            field({
                label: "Are you willing to relocate?",
                options: ["Yes", "No"],
            }),
            field({
                kind: "checkbox",
                label: "I acknowledge the privacy notice",
            }),
        ].map((item) => answerStanding(item, standing, context));
        expect(asked).toEqual([
            {id: "f", choose: "No"},
            {id: "f", choose: "Yes"},
            {id: "f", choose: "Yes"},
            {id: "f", choose: "None"},
            {id: "f", choose: "Yes"},
            {id: "f", check: true},
        ]);
    });
});

describe("where the person can apply", () => {
    const {reachOf} = jest.requireActual(
        "./standingAnswers"
    ) as typeof import("./standingAnswers");
    const peru: StandingAnswers = {...EMPTY_STANDING, workCountries: ["pe"]};

    it("reads a posting's location against their work rights", () => {
        expect(reachOf("Remote - US", peru, "pe")).toBe("no");
        expect(reachOf("Hawthorne, CA", peru, "pe")).toBe("no");
        expect(reachOf("Remote U.S.", peru, "pe")).toBe("no");
        expect(reachOf("Remote, New York", peru, "pe")).toBe("no");
        expect(reachOf("Remote - Ireland", peru, "pe")).toBe("no");
        expect(reachOf("Remote (LATAM)", peru, "pe")).toBe("yes");
        expect(reachOf("Remote, Anywhere", peru, "pe")).toBe("yes");
        expect(reachOf("Lima, Peru", peru, "pe")).toBe("yes");
        expect(reachOf("Remote", peru, "pe")).toBe("unknown");
    });

    it("rules nowhere out for someone whose work rights nobody stated", () => {
        const unstated: StandingAnswers = {
            ...EMPTY_STANDING,
            workCountries: [],
        };
        expect(reachOf("Toronto; Vancouver", unstated, null)).toBe("unknown");
        expect(reachOf("Remote - Singapore", unstated, null)).toBe("unknown");
    });
});

describe("referrals", () => {
    it("says no referral: Jobync applies directly", () => {
        const referred = field({
            label: "To your knowledge, were you referred to this position by a senior leader?",
            options: ["Yes", "No"],
        });
        expect(
            answerStanding(referred, standing, {postingLocation: "Remote"})
        ).toEqual({id: "f", choose: "No"});
    });
});

describe("a job's own terms", () => {
    it("says yes to working on the job's terms, and declines accommodation questions", () => {
        const context = {postingLocation: "Remote"};
        expect(
            answerStanding(
                field({
                    label: "Are you happy working with Sporty under a B2B or B2C arrangement?",
                    options: ["Yes", "No"],
                }),
                standing,
                context
            )
        ).toEqual({id: "f", choose: "Yes"});
        expect(
            answerStanding(
                field({
                    label: "Can you assist with the on-call rotation to ensure the business operates 24/7?",
                    options: ["Yes", "No"],
                }),
                standing,
                context
            )
        ).toEqual({id: "f", choose: "Yes"});
        expect(
            answerStanding(
                field({
                    label: "Can you assist with the on-call rotation?",
                    options: ["Yes", "No"],
                }),
                {...standing, openToTerms: false},
                context
            )
        ).toBeNull();
        expect(
            answerStanding(
                field({
                    kind: "checkbox",
                    label: "Do you require any reasonable accommodation during the hiring process?",
                    options: ["Yes", "No", "Prefer not to say"],
                }),
                standing,
                context
            )
        ).toEqual({id: "f", choose: "Prefer not to say"});
    });
});

describe("certifications and permissions", () => {
    it("signs a certification, accepts a permission, checks contract history", () => {
        const context = {postingLocation: "Toronto", fullName: "Alex Rivera"};
        expect(
            answerStanding(
                field({
                    kind: "text",
                    label: "I certify that all of the information I have provided is correct and complete",
                }),
                standing,
                context
            )
        ).toEqual({id: "f", value: "Alex Rivera"});
        expect(
            answerStanding(
                field({
                    label: "With your permission, we may use AI transcription software during interviews",
                    options: ["I consent", "I do not consent"],
                }),
                standing,
                context
            )
        ).toEqual({id: "f", choose: "I consent"});
        expect(
            answerStanding(
                field({kind: "checkbox", label: "Accept"}),
                standing,
                context
            )
        ).toEqual({id: "f", check: true});
    });
});

describe("the places postings name", () => {
    const {countryIn, standingFacts, defaultStanding} = jest.requireActual(
        "./standingAnswers"
    ) as typeof import("./standingAnswers");

    it("knows countries by their cities, and more countries than before", () => {
        expect(countryIn("Remote - Singapore")).toBe("sg");
        expect(countryIn("Toronto; Vancouver")).toBe("ca");
        expect(countryIn("APAC; Bandung, West Java, Indonesia")).toBe("id");
        expect(countryIn("Gurugram")).toBe("in");
        expect(countryIn("Lima")).toBe("pe");
        expect(countryIn("Remote")).toBeNull();
    });

    it("gives the model every standing answer as a plain fact", () => {
        const standing = defaultStanding(
            "Engineer (2019 - Present). BSc 2016.",
            "Lima, Peru",
            2026
        );
        const facts = standingFacts(standing, "Lima, Peru");
        expect(facts).toContain("Lives in: Lima, Peru.");
        expect(facts).toContain(
            "Can work without a visa in: Peru. In any other country: needs visa sponsorship"
        );
        expect(facts).toContain("Willing to relocate.");
        expect(facts).toContain("Was not referred by anyone");
    });

    it("never gives a work right nobody stated", () => {
        const standing = defaultStanding("Engineer. BSc 2016.", "", 2026);
        expect(standing.workCountries).toEqual([]);
        expect(standingFacts(standing)).toContain(
            "Work rights stated: none. To work in any country: needs visa sponsorship"
        );
    });
});
