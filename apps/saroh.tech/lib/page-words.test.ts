import { describe, expect, it } from "vitest";

import { ABOUT } from "@/content/about";
import { CONTACT } from "@/content/contact";
import { INTEGRATIONS, STRIPE_CARD } from "@/content/integrations";
import { PRICING } from "@/content/pricing";

const words = (o: unknown) => JSON.stringify(o);
const { noPrice: _absentMark, ...pricing } = PRICING;
const { planned, plannedTitle: _title, ...live } = INTEGRATIONS;

describe("the pricing, integrations, about and contact words", () => {
    it("say nothing untrue outside India", () => {
        expect(words([pricing, live, planned, ABOUT, CONTACT])).not.toMatch(
            /₹|\$\d|\b(GST|GSTIN|UPI|Razorpay|Cashfree|SMS|cancel|refund|merchant of record)\b/i,
        );
    });

    it("name a payment provider only on the list of what's not built, or on Stripe's card", () => {
        // Stripe's card is drawn only while the API says card payments
        // online are on (`cardOnline`), so a build can't claim it otherwise.
        expect(words([pricing, live, ABOUT, CONTACT])).not.toMatch(
            /\b(stripe|paypal)\b/i,
        );
        expect(STRIPE_CARD.name).toBe("Stripe");
        expect(words(STRIPE_CARD)).not.toMatch(
            /₹|\$\d|\b(GST|UPI|Razorpay|Cashfree|refund)\b|—|!/i,
        );
        expect(planned.map((g) => g.label)).toEqual(["Coming next", "Later"]);
    });

    it("give no reply time that isn't confirmed, and no address of saroh.in's", () => {
        expect(words([pricing, live, ABOUT, CONTACT])).not.toMatch(
            /@saroh\.in|working day|within \d/i,
        );
    });

    it("hold to the copy rules", () => {
        expect(words([pricing, INTEGRATIONS, ABOUT, CONTACT])).not.toMatch(
            /—|&mdash;|!|\b(please|simply|easy|oops|successfully)\b/i,
        );
    });

    it("promise email to no customer", () => {
        expect(words(INTEGRATIONS)).not.toMatch(/\bemail/i);
    });
});
