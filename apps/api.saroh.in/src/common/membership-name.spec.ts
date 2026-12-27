import { membershipNamed } from "./membership-name";

describe("membershipNamed", () => {
    it("says membership once", () => {
        expect(membershipNamed("Gold")).toBe("Gold membership");
        expect(membershipNamed("Yearly membership")).toBe("Yearly membership");
        expect(membershipNamed("Off-peak Membership ")).toBe(
            "Off-peak Membership ",
        );
    });
});
