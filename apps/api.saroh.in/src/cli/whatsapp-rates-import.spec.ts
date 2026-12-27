import { marketCode, parseRates, toMicros } from "./whatsapp-rates-import";
import { parseArgs } from "./whatsapp-rates-import.cli";

/** Made-up rates: the shape of Meta's card, not its prices. */
const CARD = [
    "Market,Currency,Marketing,Utility,Authentication,Service",
    "India,INR,1.5,0.25,0.25,0",
    "AE,INR,2.0001,n/a,,0",
    "Rest of Africa,INR,1,1,1,0",
    "Other,INR,3,1,1,0",
].join("\n");

describe("whatsapp-rates-import", () => {
    it("reads markets by name, ISO code and Other; regions are left out", () => {
        expect(marketCode("India")).toBe("IN");
        expect(marketCode("ae")).toBe("AE");
        expect(marketCode("Other")).toBe("OTHER");
        expect(marketCode("Rest of Africa")).toBeNull();
    });

    it("turns decimals into millionths, refusing anything else", () => {
        expect(toMicros("0.0107")).toBe(10_700n);
        expect(toMicros("2")).toBe(2_000_000n);
        expect(toMicros("n/a")).toBeNull();
        expect(toMicros("-1")).toBeNull();
    });

    it("parses a card: one row per market and category with a rate", () => {
        const { rows, skippedMarkets } = parseRates(CARD, null);
        expect(skippedMarkets).toEqual(["Rest of Africa"]);
        expect(rows).toContainEqual({
            currency: "INR",
            market: "IN",
            category: "MARKETING",
            rateMicros: 1_500_000n,
        });
        expect(rows.filter((r) => r.market === "AE")).toEqual([
            {
                currency: "INR",
                market: "AE",
                category: "MARKETING",
                rateMicros: 2_000_100n,
            },
            {
                currency: "INR",
                market: "AE",
                category: "SERVICE",
                rateMicros: 0n,
            },
        ]);
    });

    it("needs a currency from the file or the arguments", () => {
        expect(() => parseRates("Market,Marketing\nIndia,1", null)).toThrow(
            /currency/,
        );
        expect(
            parseRates("Market,Marketing\nIndia,1", "usd").rows[0].currency,
        ).toBe("USD");
    });

    it("reads its arguments", () => {
        expect(
            parseArgs(["card.csv", "--from=2027-01-01", "--currency=inr"]),
        ).toEqual({
            file: "card.csv",
            from: new Date("2027-01-01T00:00:00Z"),
            currency: "INR",
        });
        expect(parseArgs(["card.csv"])).toBeNull();
    });
});
