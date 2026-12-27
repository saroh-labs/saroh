import "reflect-metadata";

import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";

import { categoryOf, levelOf } from "./class-level";
import { UpdateServiceDto } from "./dto";

const problems = async (body: object) =>
    (await validate(plainToInstance(UpdateServiceDto, body))).map(
        (e) => e.property,
    );

describe("a class's level and discipline (DEC-318)", () => {
    it("takes a level from the list or null, and a discipline up to 40 characters", async () => {
        expect(
            await problems({ level: "ALL_LEVELS", category: "Yoga" }),
        ).toEqual([]);
        expect(await problems({ level: null, category: null })).toEqual([]);
        expect(await problems({ level: "EXPERT" })).toEqual(["level"]);
        expect(await problems({ category: "x".repeat(41) })).toEqual([
            "category",
        ]);
        expect(await problems({ category: 7 })).toEqual(["category"]);
    });

    it("serves only a level it knows, and keeps a discipline trimmed", () => {
        expect(levelOf("BEGINNER")).toBe("BEGINNER");
        expect(levelOf("EXPERT")).toBeNull();
        expect(levelOf(null)).toBeNull();
        expect(categoryOf("  Strength ")).toBe("Strength");
        expect(categoryOf("   ")).toBeNull();
    });
});
