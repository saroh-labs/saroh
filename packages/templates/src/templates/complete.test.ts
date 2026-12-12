import { BLOCK_META, defaultLookForTemplate } from "@saroh/block-contract";
import { describe, expect, it } from "vitest";

import { instantiateTemplate } from "../instantiate";
import type { TemplateContext } from "../manifest";
import { templateModulePageKinds, templateStylePreset } from "../manifest";
import { getTemplate, listTemplates } from "../registry";
import { templateProfileFor, templateProfileKey } from "../suggest";
import { planTemplateUpgrade } from "../upgrade";
import { completeTemplate } from "./complete";
import {
    COMPLETE_PROFILES,
    completeProfileContext,
    completeProfileFor,
    withCompleteProfileSample,
} from "./complete-profiles";

const EVERYTHING = [
    "WEBSITE",
    "COMMERCE",
    "APPOINTMENTS",
    "PAYMENTS",
    "CLASS_PACKS",
];

/** A business with every module on, in a trade. */
const full = (trade?: TemplateContext["trade"]): TemplateContext => ({
    organizationName: "Asha's Corner",
    contactEmail: "owner@example.com",
    modules: EVERYTHING,
    serviceIds: ["svc_1", "svc_2"],
    sells: true,
    hasClasses: true,
    hasPlace: true,
    trade,
});

const typesOf = (ctx: TemplateContext) =>
    instantiateTemplate(completeTemplate, ctx).pages.flatMap((p) =>
        p.sections.map((s) => s.type),
    );

describe("complete@1 (layout library U10)", () => {
    it("is registered and offered for a new site", () => {
        expect(getTemplate("complete")).toBe(completeTemplate);
        expect(listTemplates()).toContain(completeTemplate);
    });

    it.each(COMPLETE_PROFILES.map((p) => [p.id, p] as const))(
        "%s: instantiates, every section parsed, with its preview business",
        (_id, profile) => {
            const ctx = completeProfileContext(profile);
            const built = instantiateTemplate(completeTemplate, ctx);
            expect(built.pages[0].path).toBe("/");
            expect(built.pages[0].sections.length).toBeGreaterThan(10);
            // The profile names one of the template's colourways, and a look.
            expect(
                templateStylePreset(completeTemplate, profile.styleId),
            ).toBeTruthy();
            expect(
                defaultLookForTemplate(
                    templateProfileKey("complete", profile.id),
                ),
            ).toBeDefined();
        },
    );

    it("lays every home section in its recommended layout", () => {
        const home = instantiateTemplate(completeTemplate, full()).pages[0];
        for (const s of home.sections) {
            const variant = (s.content as { variant?: string }).variant;
            if (s.type === "hero" || s.type === "packs") continue;
            const meta = BLOCK_META[s.type];
            const recommended = meta.variants
                .filter((v) => "recommended" in v && v.recommended)
                .map((v) => v.id);
            expect(recommended, s.type).toContain(variant);
        }
        expect(home.sections[0].content).toMatchObject({ variant: "split" });
    });

    it("gives a florist with every module the shop, plans and classes", () => {
        const ctx = full("shop");
        const types = typesOf(ctx);
        // Packs ride in the plans section (show both, FTF-Home 8).
        const plans = instantiateTemplate(completeTemplate, ctx)
            .pages.flatMap((p) => p.sections)
            .find((s) => s.type === "plans");
        expect((plans?.content as { show?: string }).show).toBe("both");
        expect(types).not.toContain("packs");
        for (const t of [
            "productGrid",
            "plans",
            "timetable",
            "servicesList",
            "booking",
        ]) {
            expect(types).toContain(t);
        }
        expect(templateModulePageKinds(completeTemplate, ctx)).toEqual([
            "SHOP",
            "BOOK",
            "PRICES",
            "CONTACT",
        ]);
        expect(
            instantiateTemplate(completeTemplate, ctx).pages.map((p) => p.path),
        ).toContain("/classes");
    });

    it("gives a clinic no shop, no plans and no classes", () => {
        const clinic = COMPLETE_PROFILES.find((p) => p.id === "clinic");
        if (!clinic) throw new Error("no clinic profile");
        const ctx = completeProfileContext(clinic);
        const types = typesOf(ctx);
        for (const t of ["productGrid", "plans", "packs", "timetable"]) {
            expect(types).not.toContain(t);
        }
        expect(templateModulePageKinds(completeTemplate, ctx)).not.toContain(
            "SHOP",
        );
        const built = instantiateTemplate(completeTemplate, ctx);
        expect(built.pages.map((p) => p.path)).not.toContain("/classes");
        // Its buttons go to pages that are on.
        expect(built.pages[0].sections[0].content).toMatchObject({
            cta: { href: "/book" },
        });
    });

    it("sends a business with nothing on to the Contact page, never a page that is off", () => {
        const built = instantiateTemplate(completeTemplate, {
            organizationName: "Asha's Corner",
        });
        const hrefs = JSON.stringify(built).match(/"href":"[^"]*"/g) ?? [];
        expect(hrefs.length).toBeGreaterThan(0);
        for (const h of hrefs) expect(h).toBe('"href":"/contact"');
    });

    it("dresses a new site in its trade's profile, Florist when none is close", () => {
        expect(completeProfileFor("salon").id).toBe("salon");
        expect(completeProfileFor("clinic").id).toBe("clinic");
        expect(completeProfileFor("food").id).toBe("cafe");
        for (const trade of [undefined, "other", "not-a-trade", null]) {
            expect(completeProfileFor(trade).id).toBe("florist");
            expect(templateProfileFor(completeTemplate, trade)?.id).toBe(
                "florist",
            );
        }
        // An asked-for colourway wins over the trade.
        expect(templateProfileFor(completeTemplate, "salon", "yoga")?.id).toBe(
            "yoga",
        );
        // The trade's photo briefs, and a site that still parses.
        const built = instantiateTemplate(completeTemplate, {
            organizationName: "Asha's Corner",
            trade: "other",
        });
        expect(built.pages[0].sections[0].content).toMatchObject({
            imageBrief: COMPLETE_PROFILES[0].briefs.hero,
        });
    });

    it("lays a profile's sample words over a preview only", () => {
        for (const profile of COMPLETE_PROFILES) {
            const built = instantiateTemplate(
                completeTemplate,
                completeProfileContext(profile),
            );
            const preview = JSON.stringify(
                withCompleteProfileSample(profile, built),
            );
            expect(preview).toContain(profile.sample.quotes[0].quote);
            expect(preview).toContain(profile.sample.people[0].name);
            expect(preview).not.toMatch(/A placeholder/);
            expect(JSON.stringify(built)).not.toContain(
                profile.sample.quotes[0].quote,
            );
        }
    });

    it("plans nothing when a site made from complete@1 is upgraded to itself", () => {
        const ctx = full("shop");
        const made = instantiateTemplate(completeTemplate, ctx);
        const stored = made.pages.map((page) => ({
            path: page.path,
            isHome: page.isHome,
            hidden: false,
            revision: 1,
            sections: page.sections.map((s, i) => ({
                type: s.type,
                contractVersion: s.contractVersion,
                content:
                    s.type === "enquiry"
                        ? { ...(s.content as object), formId: `form_${i}` }
                        : s.content,
                hidden: false,
                key: `${page.path}#${i}`,
            })),
        }));
        const plans = planTemplateUpgrade({ stored, made: [made], next: made });
        expect(plans.every((p) => p.action === "keep")).toBe(true);
    });
});
