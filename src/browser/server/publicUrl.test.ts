import {assertPublicUrl, isPrivateAddress} from "./publicUrl";

const resolveTo =
    (...addresses: string[]) =>
    async () =>
        addresses;

describe("isPrivateAddress", () => {
    it.each([
        "127.0.0.1",
        "10.1.2.3",
        "172.16.0.9",
        "192.168.1.10",
        "169.254.169.254",
        "100.64.0.1",
        "0.0.0.0",
        "::1",
        "fd00::1",
        "fe80::1",
        "::ffff:127.0.0.1",
    ])("blocks %s", (ip) => {
        expect(isPrivateAddress(ip)).toBe(true);
    });

    it.each([
        "8.8.8.8",
        "151.101.1.69",
        "2606:4700::6810:84e5",
    ])("allows %s", (ip) => {
        expect(isPrivateAddress(ip)).toBe(false);
    });
});

describe("assertPublicUrl", () => {
    it("accepts a public https page", async () => {
        const url = await assertPublicUrl(
            "https://jobs.lever.co/acme/1",
            resolveTo("104.18.1.1")
        );
        expect(url.hostname).toBe("jobs.lever.co");
    });

    it.each([
        ["file:///etc/passwd", "Only http and https"],
        ["http://localhost:8081/", "Local addresses"],
        ["http://169.254.169.254/latest/meta-data", "private"],
        ["https://user:pass@example.com/", "credentials"],
        ["not a url", "Not a valid URL"],
    ])("rejects %s", async (raw, message) => {
        await expect(
            assertPublicUrl(raw, resolveTo("93.184.216.34"))
        ).rejects.toThrow(message);
    });

    it("rejects a public name that resolves to a private address", async () => {
        await expect(
            assertPublicUrl("https://evil.example/", resolveTo("10.0.0.5"))
        ).rejects.toThrow("private");
    });
});
