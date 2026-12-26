import { dailyLimitOf, marketOf, microsToString } from "./cost";
import { cleanBlanks, fillFor, missingBlank } from "./fill";

describe("broadcast cost helpers", () => {
    it("writes millionths as decimals", () => {
        expect(microsToString(1_250_000n)).toBe("1.25");
        expect(microsToString(25_000n)).toBe("0.025");
        expect(microsToString(12_500_000n)).toBe("12.50");
        expect(microsToString(0n)).toBe("0.00");
    });

    it("reads Meta's daily tier", () => {
        expect(dailyLimitOf("TIER_250")).toBe(250);
        expect(dailyLimitOf("TIER_1K")).toBe(1000);
        expect(dailyLimitOf("TIER_100K")).toBe(100_000);
        expect(dailyLimitOf("TIER_UNLIMITED")).toBeNull();
        expect(dailyLimitOf(undefined)).toBe(250);
    });

    it("finds a number's market", () => {
        expect(marketOf("+919876500001")).toBe("IN");
        expect(marketOf("+971501234567")).toBe("AE");
        expect(marketOf("+14155550100")).toBe("US");
    });
});

describe("broadcast blanks", () => {
    const slots = [
        { part: "body" as const, name: "1" },
        { part: "body" as const, name: "2" },
    ];

    it("keeps only known blanks in the two shapes", () => {
        expect(
            cleanBlanks(slots, {
                "body.1": { field: "first_name" },
                "body.2": { text: "6 pm  weekday" },
                "body.9": { text: "x" },
            }),
        ).toEqual({
            "body.1": { field: "first_name" },
            "body.2": { text: "6 pm weekday" },
        });
        expect(missingBlank(slots, { "body.1": { field: "first_name" } })).toBe(
            "body.2",
        );
    });

    it("fills each person's first name, 'there' when unknown", () => {
        const blanks = cleanBlanks(slots, {
            "body.1": { field: "first_name" },
            "body.2": { text: "5 Jan" },
        });
        expect(fillFor(slots, blanks, null)).toEqual([
            {
                type: "body",
                parameters: [
                    { type: "text", text: "there" },
                    { type: "text", text: "5 Jan" },
                ],
            },
        ]);
    });
});
