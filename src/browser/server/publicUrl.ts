import {isIP} from "node:net";

/**
 * Server-side guard for the web browser proxy: it only ever fetches public
 * http(s) pages. Anything that could reach the server's own network (local
 * hosts, private ranges, cloud metadata) is refused (SSRF protection).
 */

const BLOCKED_HOSTNAMES = [
    /^localhost$/i,
    /\.local$/i,
    /\.internal$/i,
    /^metadata\./i,
];

const isPrivateIPv4 = (ip: string) => {
    const [a, b] = ip.split(".").map(Number);
    return (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        (a === 100 && b >= 64 && b <= 127) ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        a >= 224
    );
};

const isPrivateIPv6 = (ip: string) => {
    const value = ip.toLowerCase();
    return (
        value === "::" ||
        value === "::1" ||
        value.startsWith("fc") ||
        value.startsWith("fd") ||
        value.startsWith("fe80") ||
        (value.startsWith("::ffff:") && isPrivateIPv4(value.slice(7)))
    );
};

export const isPrivateAddress = (ip: string): boolean => {
    const version = isIP(ip);
    if (version === 4) return isPrivateIPv4(ip);
    if (version === 6) return isPrivateIPv6(ip);
    return true;
};

export type AddressResolver = (hostname: string) => Promise<string[]>;

export class UnsafeUrlError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "UnsafeUrlError";
    }
}

/** Parses the URL and checks every address its host resolves to. */
export const assertPublicUrl = async (
    raw: string,
    resolve: AddressResolver
): Promise<URL> => {
    let url: URL;
    try {
        url = new URL(raw);
    } catch {
        throw new UnsafeUrlError("Not a valid URL");
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
        throw new UnsafeUrlError("Only http and https pages can be opened");
    }
    if (url.username || url.password) {
        throw new UnsafeUrlError("URLs with credentials aren't allowed");
    }
    const hostname = url.hostname.replace(/^\[|\]$/g, "");
    if (BLOCKED_HOSTNAMES.some((pattern) => pattern.test(hostname))) {
        throw new UnsafeUrlError("Local addresses can't be opened");
    }
    const addresses = isIP(hostname) ? [hostname] : await resolve(hostname);
    if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
        throw new UnsafeUrlError("Local or private addresses can't be opened");
    }
    return url;
};
