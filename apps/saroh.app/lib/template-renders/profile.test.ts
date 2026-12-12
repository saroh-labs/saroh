import { describe, expect, it } from "vitest";

import { templateProfileOf } from "./profile";

describe("templateProfileOf", () => {
    it("keeps one of Complete's profiles", () => {
        expect(templateProfileOf("clinic")).toBe("clinic");
        expect(templateProfileOf("florist")).toBe("florist");
    });

    it("drops anything else, so the render draws the first", () => {
        expect(templateProfileOf(undefined)).toBeUndefined();
        expect(templateProfileOf("unknown")).toBeUndefined();
        expect(templateProfileOf(["clinic", "cafe"])).toBeUndefined();
        expect(templateProfileOf("")).toBeUndefined();
    });
});
