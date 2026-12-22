// The controllers pull in better-auth's ESM through their guards, which
// ts-jest cannot transform; stubbed as `sites.controller.spec.ts` does.
jest.mock("../../common/guards/better-auth.guard", () => ({
    BetterAuthGuard: class BetterAuthGuard {},
}));
jest.mock("../../common/guards/organization.guard", () => ({
    OrganizationGuard: class OrganizationGuard {},
}));

import { BadRequestException } from "@nestjs/common";
import { getTemplate } from "@saroh/templates";

import type { OrganizationContext } from "../../common/types/organization-context";
import type { SitePreviewLinksService } from "./site-preview-links.service";
import {
    assertOfferedForNewSites,
    KIND_TEMPLATE,
    kindTemplate,
    startTemplateId,
} from "./site-template";
import { SitesController } from "./sites.controller";
import type { SitesService } from "./sites.service";
import { StarterContentController } from "./starter-content.controller";
import { templateCatalogue } from "./template-catalogue";

const ctx: OrganizationContext = {
    organizationId: "org_1",
    userId: "user_1",
    role: "OWNER",
};

const NOT_OFFERED = {
    status: 400,
    response: {
        message: "That template isn't offered any more.",
        details: { field: "templateId" },
    },
};

/**
 * DEC-295: Complete is the only template a new site starts from. The
 * others are hidden for new sites, never removed: a site built from one
 * still finds it.
 */
describe("new sites start from Complete only (DEC-295)", () => {
    it("starts every kind's new site from Complete when none is asked for", () => {
        expect(Object.values(KIND_TEMPLATE)).toEqual([
            "complete",
            "complete",
            "complete",
        ]);
    });

    it("starts a gym's new site from Ironworks, and a gallery pick still wins (DEC-311)", () => {
        expect(startTemplateId("BUSINESS", "gym")).toBe("ironworks");
        expect(kindTemplate("BUSINESS", "gym")).toEqual({
            id: "ironworks",
            name: "Ironworks",
        });
        expect(startTemplateId("BUSINESS", "salon")).toBe("complete");
        expect(startTemplateId("SOLO", null)).toBe("complete");
        expect(startTemplateId("BUSINESS", "gym", "ring")).toBe("ring");
        // A pick no longer offered falls back to the trade's start.
        expect(startTemplateId("BUSINESS", "gym", "bakery")).toBe("ironworks");
        expect(startTemplateId("BUSINESS", "gym", "nope")).toBe("ironworks");
    });

    it("refuses a new site from a hidden template, and lets Complete through", async () => {
        const createFromTemplate = jest
            .fn()
            .mockResolvedValue({ siteId: "site_1" });
        const controller = new SitesController(
            { createFromTemplate } as unknown as SitesService,
            {} as unknown as SitePreviewLinksService,
        );
        expect(() =>
            controller.create(ctx, { name: "Rye", templateId: "bakery" }),
        ).toThrow(BadRequestException);
        try {
            controller.create(ctx, { name: "Rye", templateId: "bakery" });
        } catch (error) {
            expect(error).toMatchObject(NOT_OFFERED);
        }
        expect(createFromTemplate).not.toHaveBeenCalled();

        await controller.create(ctx, { name: "Rye", templateId: "complete" });
        await controller.create(ctx, { name: "Rye" });
        expect(createFromTemplate).toHaveBeenCalledTimes(2);
    });

    it("refuses starting a draft over from a hidden template", () => {
        const controller = new StarterContentController();
        expect(() =>
            controller.copy(ctx, "site_1", {
                look: "quiet",
                templateId: "salon",
            }),
        ).toThrow(BadRequestException);
    });

    it("leaves an unknown id to the create path's own answer", () => {
        expect(() => assertOfferedForNewSites("no-such")).not.toThrow();
        expect(() => assertOfferedForNewSites(undefined)).not.toThrow();
    });

    it("still names every template in the editor's catalogue, so a site built from a hidden one shows it", () => {
        const ids = templateCatalogue().map((t) => t.id);
        expect(ids).toEqual(expect.arrayContaining(["bakery", "complete"]));
        expect(getTemplate("bakery")).toBeDefined();
    });
});
