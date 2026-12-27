import {
    BATCH_DESCRIPTION_MAX,
    batchDescription,
    batchesPath,
    batchRules,
    checkedChange,
    classesAMonth,
    enrollmentStarts,
    placesShown,
    RECOMMENDED,
    rulesOf,
} from "./batch-rules";

describe("a batch's short line", () => {
    it("is trimmed, none when blank, and refused past a card's two lines", () => {
        expect(batchDescription("  Five mornings, one crew.  ")).toBe(
            "Five mornings, one crew.",
        );
        expect(batchDescription("   ")).toBeNull();
        expect(batchDescription(null)).toBeNull();
        expect(batchDescription(undefined)).toBeNull();
        expect(
            batchDescription("x".repeat(BATCH_DESCRIPTION_MAX)),
        ).toHaveLength(BATCH_DESCRIPTION_MAX);
        expect(
            batchDescription("x".repeat(BATCH_DESCRIPTION_MAX + 1)),
        ).toBeUndefined();
    });
});

describe("batch rules (DEC-315)", () => {
    it("no row is the Recommended setup", () => {
        expect(rulesOf(null)).toEqual(RECOMMENDED);
        expect(RECOMMENDED).toMatchObject({
            placesLeft: "ALWAYS",
            dropInPrice: true,
            pickDays: true,
            approval: false,
            packs: "NEXT",
            skipHours: 12,
            aheadWeeks: 2,
            // A freed place is emailed and held 12 hours (Recommended).
            freedPlace: "OFFER",
        });
    });

    it("a batch's own settings win over the business's", () => {
        const r = batchRules(RECOMMENDED, {
            placesLeft: "NEVER",
            pickDays: null,
            approval: true,
            freedPlace: null,
        });
        expect(r.placesLeft).toBe("NEVER");
        expect(r.pickDays).toBe(true);
        expect(r.approval).toBe(true);
        expect(r.freedPlace).toBe("OFFER");
        expect(
            batchRules(RECOMMENDED, {
                placesLeft: null,
                pickDays: null,
                approval: null,
                freedPlace: "AUTO",
            }).freedPlace,
        ).toBe("AUTO");
    });

    it("refuses what isn't a choice", () => {
        expect(() => checkedChange({ skipHours: 5 })).toThrow();
        expect(() => checkedChange({ placesLeft: "SOME" as never })).toThrow();
        expect(checkedChange({ aheadWeeks: 4 })).toEqual({ aheadWeeks: 4 });
        expect(() => checkedChange({ freedPlace: "LATER" as never })).toThrow();
        expect(checkedChange({ freedPlace: "AUTO" })).toEqual({
            freedPlace: "AUTO",
        });
    });

    it("places left: full always said, quiet otherwise as chosen", () => {
        expect(placesShown(0, "NEVER")).toBe(0);
        expect(placesShown(8, "FEW")).toBeNull();
        expect(placesShown(4, "FEW")).toBe(4);
        expect(placesShown(8, "ALWAYS")).toBe(8);
    });

    it("a member's starts: their days, from the start day, two weeks ahead", () => {
        // From Tue 22 Dec 2026, Mondays and Thursdays at 6:30 am in Kolkata.
        const from = new Date("2026-12-21T12:00:00Z");
        const starts = enrollmentStarts({
            days: [1, 4],
            startMinute: 390,
            zone: "Asia/Kolkata",
            startsOn: "2026-12-22",
            from,
            until: new Date(from.getTime() + 14 * 86_400_000),
        });
        expect(starts.map((d) => d.toISOString())).toEqual([
            "2026-12-24T01:00:00.000Z",
            "2026-12-28T01:00:00.000Z",
            "2026-12-31T01:00:00.000Z",
            "2027-01-04T01:00:00.000Z",
        ]);
    });

    it("a member who left keeps nothing after it", () => {
        const from = new Date("2026-12-21T12:00:00Z");
        const starts = enrollmentStarts({
            days: [1, 2, 3, 4, 5],
            startMinute: 390,
            zone: "Asia/Kolkata",
            startsOn: "2026-12-21",
            from,
            until: new Date(from.getTime() + 14 * 86_400_000),
            keepUntil: new Date("2026-12-27T18:29:00Z"),
        });
        expect(starts).toHaveLength(4);
    });

    it("about 13 classes a month for three days, 9 for two", () => {
        expect(classesAMonth(3)).toBe(13);
        expect(classesAMonth(2)).toBe(9);
    });
});

describe("batchesPath", () => {
    const page = (path: string, variant: string, isHome = false) => ({
        path,
        isHome,
        sections: [{ type: "timetable", content: { variant } }],
    });
    it("finds the published page that shows batches", () => {
        expect(
            batchesPath({
                pages: [page("/week", "list"), page("classes", "batches")],
            }),
        ).toBe("/classes");
        expect(batchesPath({ pages: [page("home", "batches", true)] })).toBe(
            "/",
        );
        expect(batchesPath({ pages: [page("/week", "list")] })).toBeNull();
        expect(batchesPath(null)).toBeNull();
    });
});
