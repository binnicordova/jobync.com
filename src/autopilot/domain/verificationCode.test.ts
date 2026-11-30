import {type CodeNotification, extractCode, pickCode} from "./verificationCode";

const note = (overrides: Partial<CodeNotification>): CodeNotification => ({
    app: "com.google.android.gm",
    title: "",
    text: "",
    postedAt: 1_000_000,
    ...overrides,
});

describe("verification codes", () => {
    it("reads the code in an email, an SMS or a WhatsApp message", () => {
        expect(
            extractCode(
                "Security code for your application to Coinbase\nCopy and paste this code into the security code field on your application: 65373630"
            )
        ).toBe("65373630");
        expect(extractCode("Your verification code is 482-913")).toBe("482913");
        expect(extractCode("Tu código de verificación es: 7F3K9Q")).toBe(
            "7F3K9Q"
        );
    });

    it("ignores messages without a code, and years or amounts", () => {
        expect(extractCode("Thanks for applying to Acme in 2026!")).toBeNull();
        expect(extractCode("Your code expires in 10 minutes")).toBeNull();
    });

    it("never uses a code from an unrelated message", () => {
        const bank = note({
            title: "Bank",
            text: "Your login code is 111111",
            postedAt: 1_000_500,
        });
        expect(
            pickCode([bank], 1_000_000, ["Coinbase", "greenhouse"])
        ).toBeNull();
    });

    it("uses only a fresh message meant for this application", () => {
        const since = 1_000_000;
        const notifications = [
            note({
                title: "Bank",
                text: "Your login code is 111111",
                postedAt: since + 2_000,
            }),
            note({
                title: "Security code for your application to Coinbase",
                text: "Your code: 65373630",
                postedAt: since + 1_000,
            }),
            note({
                title: "Old",
                text: "Security code for your application: 99999999",
                postedAt: since - 600_000,
            }),
        ];
        expect(pickCode(notifications, since, ["Coinbase", "greenhouse"])).toBe(
            "65373630"
        );
        expect(
            pickCode(notifications.slice(2), since, ["Coinbase"])
        ).toBeNull();
    });
});
