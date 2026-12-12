import { describe, expect, it } from "vitest";

import { ownProfileOf, profileStartWords } from "./template-preview";

/** Complete's business profiles in the preview (layout library U11). */
describe("ownProfileOf", () => {
    it("opens a salon on Salon, and a business without a trade on the first", () => {
        expect(ownProfileOf("complete", "salon")?.id).toBe("salon");
        expect(ownProfileOf("complete", "clinic")?.id).toBe("clinic");
        expect(ownProfileOf("complete", null)?.id).toBe("florist");
    });

    it("is none for a template without profiles", () => {
        expect(ownProfileOf("gym", "gym")).toBeUndefined();
        expect(ownProfileOf("no-such", "salon")).toBeUndefined();
    });
});

describe("profileStartWords", () => {
    const salon = ownProfileOf("complete", "salon");
    const clinic = ownProfileOf("complete", "clinic");
    if (!salon || !clinic) throw new Error("Complete has no profiles");

    it("says the site starts as the business's own trade, not the one seen", () => {
        expect(profileStartWords(clinic, salon, "salon")).toBe(
            `You're seeing it as ${clinic.name}. Your site starts as ${salon.name}, the one for your trade. The sample's words stay in the preview.`,
        );
    });

    it("says nothing of seeing when the business's own is shown", () => {
        expect(profileStartWords(salon, salon, "salon")).toBe(
            `Your site starts as ${salon.name}, the one for your trade. The sample's words stay in the preview.`,
        );
    });

    it("says why it is the first, with no trade or none made for it", () => {
        const first = ownProfileOf("complete", null);
        if (!first) throw new Error("no first profile");
        expect(profileStartWords(first, first, null)).toContain(
            "until your business has a trade set",
        );
        expect(profileStartWords(first, first, "other")).toContain(
            "none is made for your trade yet",
        );
    });
});
