import { sameText } from "./same-text";

describe("sameText (DEV_LEARNINGS 2026-12-15)", () => {
    it("escapes the ILIKE wildcards and the escape character", () => {
        expect(sameText("a_ha%@x.com")).toEqual({
            equals: "a\\_ha\\%@x.com",
            mode: "insensitive",
        });
        expect(sameText("a\\b").equals).toBe("a\\\\b");
    });

    it("leaves a plain address as it is", () => {
        expect(sameText("Asha@X.com")).toEqual({
            equals: "Asha@X.com",
            mode: "insensitive",
        });
    });
});
