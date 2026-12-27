import { describe, expect, it } from "vitest";

import { instantiateTemplate } from "./instantiate";
import type { TemplateContext } from "./manifest";
import {
    getTemplate,
    HIDDEN_FOR_NEW_SITES,
    isOfferedForNewSites,
    listTemplates,
    templatesForNewSites,
} from "./registry";

const ctx: TemplateContext = { organizationName: "Kiln Street" };

/**
 * DEC-295: Complete is the only template a new site starts from; every
 * other one is hidden, never removed (owner, 10 Dec).
 */
describe("templates for new sites (DEC-295)", () => {
    it("offers Complete, and the five gym looks' templates (DEC-317)", () => {
        expect(templatesForNewSites().map((t) => t.id)).toEqual([
            "complete",
            "ironworks",
            "ring",
            "flow",
            "pulse",
            "club",
        ]);
        expect(isOfferedForNewSites("complete")).toBe(true);
        expect(isOfferedForNewSites("bakery")).toBe(false);
    });

    // A guard against removal: every template the registry had when the
    // others were hidden is still registered and still lays down its pages.
    it.each([
        "starter",
        "personal",
        "portfolio",
        "writing",
        "blogs",
        "ceramics",
        "gym",
        "bakery",
        "studio",
        "developer",
        "dietician",
        "salon",
        "clinic",
        "complete",
    ])("%s is still registered and instantiates", (id) => {
        const template = getTemplate(id);
        expect(template).toBeDefined();
        expect(listTemplates()).toContain(template);
        if (!template) return;
        expect(instantiateTemplate(template, ctx).pages.length).toBeGreaterThan(
            0,
        );
    });

    it("hides only registered ids, so the list is the single switch", () => {
        const ids = listTemplates().map((t) => t.id);
        for (const id of HIDDEN_FOR_NEW_SITES) expect(ids).toContain(id);
        expect(templatesForNewSites()).toEqual(
            listTemplates().filter((t) => !HIDDEN_FOR_NEW_SITES.includes(t.id)),
        );
    });
});
