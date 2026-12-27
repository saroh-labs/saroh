import {
    DEFAULT_SETTINGS,
    settingsOf,
    signVisitorToken,
    verifyVisitorToken,
    waLink,
} from "./webchat";

const SECRET = "test-secret";

describe("website chat visitor token", () => {
    const token = signVisitorToken(SECRET, "site1", "conv0000001");

    it("names its conversation on its own site", () => {
        expect(verifyVisitorToken(SECRET, "site1", token)).toBe("conv0000001");
    });

    it("opens nothing on another site, under another key, or edited", () => {
        expect(verifyVisitorToken(SECRET, "site2", token)).toBeNull();
        expect(verifyVisitorToken("other", "site1", token)).toBeNull();
        const other = token.replace("conv0000001", "conv0000002");
        expect(verifyVisitorToken(SECRET, "site1", other)).toBeNull();
        expect(verifyVisitorToken(SECRET, "site1", undefined)).toBeNull();
        expect(verifyVisitorToken(SECRET, "site1", "v1.x.y")).toBeNull();
    });
});

describe("settingsOf", () => {
    it("fills what's missing with the defaults", () => {
        expect(settingsOf(null)).toEqual(DEFAULT_SETTINGS);
        expect(settingsOf({ greeting: "  Hello  ", askName: false })).toEqual({
            ...DEFAULT_SETTINGS,
            greeting: "Hello",
            askName: false,
        });
    });
});

it("waLink keeps only the number's digits", () => {
    expect(waLink("+91 98765 43210")).toBe("https://wa.me/919876543210");
    expect(waLink(null)).toBeNull();
});
