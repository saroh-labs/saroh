import { describe, expect, it } from "vitest";

import { categoryCostWords, money, skipWords, statusWords } from "./words";

describe("broadcast words", () => {
    it("shows amounts in the account's currency, rates to four places", () => {
        expect(money("12.50", "INR")).toBe("₹12.50");
        expect(money("0.025", "USD", true)).toBe("$0.025");
        expect(money(null, "INR")).toBeNull();
        expect(money("1.00", null)).toBe("1.00");
    });

    it("names statuses, skips and Meta's categories", () => {
        expect(statusWords("DONE").label).toBe("Sent");
        expect(skipWords("stopped")).toBe("said stop to offers");
        expect(categoryCostWords("MARKETING")).toBe("Offers");
        expect(categoryCostWords("SERVICE")).toBe("Replies");
    });
});
