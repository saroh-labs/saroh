import { describe, expect, it, vi } from "vitest";

import type { TemplatePreviewDetails } from "@/lib/sites/template-preview";

import { withProfileWords } from "./use-preview-details";

vi.mock("@/lib/sites/actions", () => ({
    readTemplatePreview: () => Promise.resolve(null),
}));

const details = (
    context: TemplatePreviewDetails["context"],
): TemplatePreviewDetails => ({
    context,
    services: [],
    visit: null,
    facts: { team: [] },
});

describe("withProfileWords (layout library U11)", () => {
    it("keeps the business's own words, and fills the rest from the profile", () => {
        const out = withProfileWords(
            details({
                organizationName: "Asha's Corner",
                tagline: "",
                modules: ["WEBSITE", "COMMERCE"],
                serviceIds: ["svc-1"],
            }),
            "clinic",
        );
        expect(out.context.organizationName).toBe("Asha's Corner");
        // No tagline of its own: the profile's line.
        expect(out.context.tagline).toBeTruthy();
        // What is laid down is the profile's: a clinic has no shop.
        expect(out.context.modules).not.toContain("COMMERCE");
        expect(out.context.modules).toContain("APPOINTMENTS");
        expect(out.context.serviceIds).toEqual(["svc-1"]);
    });

    it("keeps a tagline the business has", () => {
        const out = withProfileWords(
            details({ organizationName: "Asha's Corner", tagline: "Ours" }),
            "florist",
        );
        expect(out.context.tagline).toBe("Ours");
    });

    it("leaves the details as they are for an unknown profile", () => {
        const given = details({ organizationName: "Asha's Corner" });
        expect(withProfileWords(given, "no-such")).toBe(given);
    });
});
