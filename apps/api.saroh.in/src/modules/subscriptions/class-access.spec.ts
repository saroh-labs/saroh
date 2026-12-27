import { includesClass, membershipPays } from "./class-access";

const plan = (
    classAccess: string | null,
    classesPerMonth: number | null,
    items: { serviceId: string | null; batchId: string | null }[] = [],
) => ({ classAccess, classesPerMonth, classAccessItems: items });

describe("class access (DEC-315)", () => {
    it("an unlimited plan that includes classes pays for any class", () => {
        expect(membershipPays(plan("ALL", null), null, "s1")).toBe(true);
    });

    it("a plan with no class access never pays", () => {
        expect(membershipPays(plan("NONE", null), null, "s1")).toBe(false);
        expect(membershipPays(plan("NONE", 12), 12, "s1")).toBe(false);
    });

    it("a capped plan from before the setting is unchanged", () => {
        expect(membershipPays(plan(null, 12), 12, "s1")).toBe(true);
        expect(membershipPays(plan(null, 12), 0, "s1")).toBe(false);
    });

    it("a plan from before the setting with no limit is not read as unlimited", () => {
        expect(membershipPays(plan(null, null), null, "s1")).toBe(false);
    });

    it("a chosen plan pays for its classes and batches only", () => {
        const p = plan("CHOSEN", null, [
            { serviceId: "s1", batchId: null },
            { serviceId: null, batchId: "b2" },
        ]);
        expect(includesClass(p, "s1")).toBe(true);
        expect(includesClass(p, "s2")).toBe(false);
        expect(includesClass(p, "s2", "b2")).toBe(true);
        expect(membershipPays(p, null, "s3")).toBe(false);
    });
});
