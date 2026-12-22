import "reflect-metadata";

import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";

import { PlanSiteCardDto } from "./dto";
import { cleanFeatures } from "./plan-site-card";

const problems = async (body: object) =>
    (await validate(plainToInstance(PlanSiteCardDto, body))).map(
        (e) => e.property,
    );

describe("a plan's card on the site (DEC-318)", () => {
    it("trims each line and drops blanks and repeats, in order", () => {
        expect(
            cleanFeatures(["  Gym floor ", "", "Lockers", "Gym floor", "   "]),
        ).toEqual(["Gym floor", "Lockers"]);
    });

    it("takes up to 8 lines of 80 characters, and a real boolean", async () => {
        const eight = Array.from({ length: 8 }, (_, i) => `Line ${i}`);
        expect(await problems({ features: eight, highlighted: true })).toEqual(
            [],
        );
        expect(await problems({ features: [...eight, "Nine"] })).toEqual([
            "features",
        ]);
        expect(await problems({ features: ["x".repeat(81)] })).toEqual([
            "features",
        ]);
        expect(await problems({ features: "Gym floor" })).toEqual(["features"]);
        expect(await problems({ highlighted: "yes" })).toEqual(["highlighted"]);
    });
});
