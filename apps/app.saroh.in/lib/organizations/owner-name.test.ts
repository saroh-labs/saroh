import { describe, expect, it } from "vitest";

import { ownerFirstName } from "./owner-name";

describe("ownerFirstName", () => {
    it("names the first owner with a name, by first name", () => {
        expect(
            ownerFirstName([
                { role: "ADMIN", name: "Meera Kapoor" },
                { role: "OWNER", name: " " },
                { role: "MEMBER", roleKey: "OWNER", name: "Vikram Sethi" },
            ]),
        ).toBe("Vikram");
    });

    it("is null with no named owner", () => {
        expect(ownerFirstName([{ role: "ADMIN", name: "Meera" }])).toBeNull();
    });
});
