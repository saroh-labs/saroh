import { describe, expect, it } from "vitest";

import { businessAddress, defaultSite, onlySite } from "./default-site";

const read = {
    address: "gulmohar",
    origin: "https://gulmohar.in",
    platformOrigin: "https://gulmohar.saroh.app",
};

describe("one web address per business (DEC-230)", () => {
    it("shows the site at the default address, else the first", () => {
        const sites = [
            { id: "a", subdomain: "gulmohar-academy" },
            { id: "b", subdomain: "gulmohar" },
        ];
        expect(defaultSite(sites, read)?.id).toBe("b");
        expect(defaultSite(sites, null)?.id).toBe("a");
        expect(defaultSite([], read)).toBeNull();
    });

    it("is the business's address, its own domain when it has one", () => {
        expect(
            businessAddress({ subdomain: "other" }, read, "saroh.app")?.host,
        ).toBe("gulmohar.in");
        expect(
            businessAddress({ subdomain: "rye" }, null, "saroh.app")?.host,
        ).toBe("rye.saroh.app");
    });
});

describe("Website opens the only site straight away (DEC-292)", () => {
    it("is the one site, and nothing with none, several or no list", () => {
        expect(onlySite([{ id: "a" }])).toEqual({ id: "a" });
        expect(onlySite([])).toBeNull();
        expect(onlySite([{ id: "a" }, { id: "b" }])).toBeNull();
        // A list that couldn't be read is never a redirect.
        expect(onlySite(null)).toBeNull();
    });
});
