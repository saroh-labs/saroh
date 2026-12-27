import { describe, expect, it } from "vitest";

import { gymsPage } from "./gyms-page";

describe("/solutions/gyms", () => {
    it("carries nothing Indian", () => {
        expect(JSON.stringify([gymsPage(true), gymsPage(false)])).not.toMatch(
            /₹|\bGST\b|\bUPI\b|Razorpay|Cashfree|\bIndia\b/,
        );
    });

    it("marks what a member joins as coming, until it works here", () => {
        const soon = (on: boolean) => {
            const page = gymsPage(on);
            return [...page.day, ...page.features.tiles]
                .filter((x) => x.soon)
                .map((x) => x.scene);
        };
        expect(soon(true)).toEqual(["qr", "fees", "bill", "account"]);
        expect(soon(false)).toEqual([]);
    });
});
