import { templateMediaBase } from "./site-template";

describe("templateMediaBase", () => {
    it("is the business's bucket's address: Global's own where it has one", () => {
        const main = "https://media.example.test/";
        const global = "https://media-g.example.test";
        expect(templateMediaBase(false, main, global)).toBe(
            "https://media.example.test",
        );
        expect(templateMediaBase(true, main, global)).toBe(global);
        expect(templateMediaBase(true, main, undefined)).toBe(
            "https://media.example.test",
        );
        expect(templateMediaBase(true, undefined, undefined)).toBeUndefined();
    });
});
