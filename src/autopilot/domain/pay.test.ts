import {PAY_NUDGE, payFloorOf, payNudge, payRangeOf} from "./pay";
import {salaryFromPosting} from "./standingAnswers";

describe("the range a posting publishes", () => {
    it("reads it in the posting's own currency", () => {
        expect(
            payRangeOf(
                "About us\nThe base salary range for this role is $150,000 - $190,000."
            )
        ).toEqual({low: 150_000, high: 190_000, currency: "USD"});
        expect(payRangeOf("Compensation: EUR 80k–60k")).toEqual({
            low: 60_000,
            high: 80_000,
            currency: "EUR",
        });
        expect(payRangeOf("Salary: CA$120,000 - CA$140,000")?.currency).toBe(
            "CAD"
        );
        expect(payRangeOf("Rango salarial: MXN 600,000 - 800,000")).toEqual({
            low: 600_000,
            high: 800_000,
            currency: "MXN",
        });
    });

    it("leaves out what isn't a yearly range", () => {
        expect(payRangeOf("Great team, 2,000 users")).toBeNull();
        expect(payRangeOf("Pay: MXN 45,000 - 60,000 per month")).toBeNull();
        expect(payRangeOf("Salario: MXN 40,000 - 55,000 mensuales")).toBeNull();
        expect(payRangeOf("Base salary $150,000 + equity")).toBeNull();
    });

    it("gives the salary answer the same reading", () => {
        expect(
            salaryFromPosting("Salary: MXN 600,000 - 800,000 per year")
        ).toBe("700,000 MXN per year");
        expect(salaryFromPosting("Base pay 100,000 - 120,000")).toBe(
            "110,000 USD per year"
        );
    });
});

describe("the pay the person asks for", () => {
    it("reads the lowest yearly amount in the currency it names", () => {
        expect(payFloorOf("120000 USD per year")).toEqual({
            amount: 120_000,
            currency: "USD",
        });
        expect(payFloorOf("$120k - $140k")).toEqual({
            amount: 120_000,
            currency: "USD",
        });
        expect(payFloorOf("€ 65.000")).toEqual({
            amount: 65_000,
            currency: "EUR",
        });
    });

    it("sets no floor it can't compare", () => {
        expect(payFloorOf("")).toBeNull();
        expect(payFloorOf("120000")).toBeNull();
        expect(payFloorOf("Negotiable")).toBeNull();
        expect(payFloorOf("$60 per hour")).toBeNull();
    });
});

describe("the pay floor in the ranking", () => {
    const floor = payFloorOf("120,000 USD");

    it("moves a posting paying above the ask a little up", () => {
        expect(payNudge(floor, "Salary: $130,000 - $160,000")).toBe(PAY_NUDGE);
        // The midpoint sits above the ask, so the range does too.
        expect(payNudge(floor, "Salary: $110,000 - $150,000")).toBe(PAY_NUDGE);
    });

    it("moves a posting paying under the ask a little down", () => {
        expect(payNudge(floor, "Salary: $80,000 - $100,000")).toBe(-PAY_NUDGE);
    });

    it("changes nothing without a range, an ask or the same currency", () => {
        expect(payNudge(floor, "We build mobile apps.")).toBe(0);
        expect(payNudge(null, "Salary: $130,000 - $160,000")).toBe(0);
        expect(payNudge(floor, "Salary: EUR 130,000 - 160,000")).toBe(0);
        expect(payNudge(floor, "Salary: $100,000 - $130,000")).toBe(0);
    });
});
