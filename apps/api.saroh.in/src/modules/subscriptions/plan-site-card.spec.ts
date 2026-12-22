import { cleanFeatures } from "./plan-site-card";

describe("cleanFeatures (DEC-318)", () => {
    it("trims each line and drops blanks and repeats, in order", () => {
        expect(
            cleanFeatures(["  Gym floor ", "", "Lockers", "Gym floor", "   "]),
        ).toEqual(["Gym floor", "Lockers"]);
    });
});
