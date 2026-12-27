import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { heroPhotoOf } from "./brand";

describe("heroPhotoOf", () => {
    it("reads the first shown hero's photo", () => {
        expect(
            heroPhotoOf([
                {
                    type: "hero",
                    hidden: true,
                    content: { image: { src: "a" } },
                },
                { type: "text", content: {} },
                { type: "hero", content: { image: { src: "b" } } },
            ]),
        ).toBe("b");
    });

    it("is null with no hero, or a hero without a photo", () => {
        expect(heroPhotoOf([])).toBeNull();
        expect(heroPhotoOf([{ type: "hero", content: {} }])).toBeNull();
    });
});
