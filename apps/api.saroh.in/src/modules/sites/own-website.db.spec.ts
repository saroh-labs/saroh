/**
 * "Use my own website" (DEC-296 B) against a real Postgres: while the
 * business setting is on, its Saroh site is served on no host — subdomain,
 * custom domain, publication by id, preview link, test release, moved
 * address — and `siteOriginOf` hands out no link. Publishing still works.
 * Turning it on or off queues the site's pages for revalidation; only an
 * owner or admin may, and only for their own business.
 *
 * Runs in the integration project (TEST_DATABASE_URL).
 */
jest.mock("../../env", () => {
    const actual = jest.requireActual<typeof import("../../env")>("../../env");
    // The page cache on, so a change queues its revalidation (#863). Not in
    // RLS mode: the job is written without an organization (site-looks.db.spec).
    const rls = ["1", "on", "true"].includes(
        (process.env.TEST_RLS ?? "").trim().toLowerCase(),
    );
    return {
        ...actual,
        env: new Proxy(actual.env, {
            get: (target, key) =>
                key === "SITE_PAGE_CACHE" && !rls
                    ? "on"
                    : (target as Record<string | symbol, unknown>)[key],
        }),
    };
});

import { ForbiddenException } from "@nestjs/common";
import { prisma } from "@saroh/database";
import { randomBytes } from "node:crypto";

import { isRlsTestMode } from "../../../test/rls-mode";
import type { OrganizationContext } from "../../common/types/organization-context";
import type { EntitlementService } from "../billing/entitlement.service";
import { FixedWindowRateLimiter } from "../bookings/rate-limiter";
import { setUsesOwnWebsite } from "./own-website";
import { SITE_PAGES_REVALIDATE_TYPE } from "./page-cache-revalidate";
import { siteRootDomain } from "./site-host-mode";
import { siteMovedTo } from "./site-moved";
import { siteOriginOf } from "./site-origin";
import {
    hashPreviewToken,
    SitePreviewLinksService,
} from "./site-preview-links.service";
import { SitesService } from "./sites.service";
import { resolveTestRelease } from "./test-release-lookup";

const sites = new SitesService({
    check: jest.fn().mockResolvedValue(true),
    can: jest.fn().mockResolvedValue(true),
    getEntitlements: jest.fn(),
} as unknown as EntitlementService);
const previews = new SitePreviewLinksService(sites);

const tag = `${process.pid}x${Date.now().toString(36)}`;
let seq = 0;
const uniq = (label: string) => `${label}${tag}${++seq}`;
const DAY = 86_400_000;

beforeAll(async () => {
    for (const key of ["SITE_TEST_RELEASES", "API_STOREFRONT"]) {
        await prisma.featureFlag.upsert({
            where: { key },
            create: { key, enabledByDefault: false },
            update: {},
        });
    }
});

/**
 * A published business at `<subdomain>.<root>` and a verified domain, with a
 * preview link, a test-release link and an old address that forwards.
 */
async function business() {
    const org = await prisma.organization.create({
        data: { name: "Rye Bakes", slug: uniq("own-") },
    });
    const user = await prisma.user.create({
        data: { email: `${uniq("own-user-")}@example.com` },
    });
    const ctx: OrganizationContext = {
        organizationId: org.id,
        userId: user.id,
        role: "OWNER",
    };
    const subdomain = uniq("own");
    const { siteId } = await sites.createFromTemplate(ctx, {
        name: "Rye Bakes",
        templateId: "writing",
    });
    await prisma.site.update({ where: { id: siteId }, data: { subdomain } });
    await sites.publishSite(ctx, siteId);
    const hostname = `shop.${subdomain}.example.in`;
    await prisma.domain.create({
        data: {
            organizationId: org.id,
            siteId,
            hostname,
            status: "VERIFIED",
            verificationToken: "t",
            verifiedAt: new Date(),
        },
    });

    const previewToken = randomBytes(32).toString("base64url");
    await prisma.sitePreviewLink.create({
        data: {
            siteId,
            organizationId: org.id,
            tokenHash: hashPreviewToken(previewToken),
            createdByUserId: user.id,
            expiresAt: new Date(Date.now() + 7 * DAY),
        },
    });

    await prisma.featureFlagOverride.createMany({
        data: ["SITE_TEST_RELEASES", "API_STOREFRONT"].map((flagKey) => ({
            flagKey,
            organizationId: org.id,
            enabled: true,
        })),
    });
    const publication = await prisma.publication.create({
        data: {
            siteId,
            organizationId: org.id,
            kind: "TEST",
            snapshot: { pages: [] },
            templateId: "writing",
            templateVersion: 1,
            publishedByUserId: user.id,
        },
    });
    const release = await prisma.siteTestRelease.create({
        data: {
            siteId,
            organizationId: org.id,
            publicationId: publication.id,
            number: 1,
            name: "Diwali menu",
            fingerprint: uniq("fp-"),
            createdByUserId: user.id,
        },
    });
    const testToken = randomBytes(32).toString("base64url");
    await prisma.siteTestReleaseLink.create({
        data: {
            testReleaseId: release.id,
            siteId,
            organizationId: org.id,
            tokenHash: hashPreviewToken(testToken),
            purpose: "SHARE",
            createdByUserId: user.id,
            expiresAt: new Date(Date.now() + 7 * DAY),
        },
    });

    const oldAddress = uniq("old");
    await prisma.addressReservation.create({
        data: {
            organizationId: org.id,
            address: oldAddress,
            siteId,
            redirectUntil: new Date(Date.now() + 30 * DAY),
            reservedUntil: new Date(Date.now() + 30 * DAY),
        },
    });

    return {
        ctx,
        siteId,
        subdomain,
        hostname,
        previewToken,
        testHost: `test--${subdomain}.${siteRootDomain()}`,
        testToken,
        oldAddress,
    };
}

type Business = Awaited<ReturnType<typeof business>>;

const moved = (address: string) =>
    siteMovedTo(address, "visitor", {
        limiter: new FixedWindowRateLimiter(1_000),
    });

async function revalidations(siteId: string) {
    const jobs = await prisma.job.findMany({
        where: { type: SITE_PAGES_REVALIDATE_TYPE },
        select: { payload: true },
    });
    return jobs
        .map((j) => j.payload as { cause?: string; siteIds?: string[] })
        .filter(
            (p) => p.cause === "own-website" && p.siteIds?.includes(siteId),
        );
}

async function expectServed(b: Business) {
    await expect(
        sites.getPublicationBySubdomain(b.subdomain),
    ).resolves.toMatchObject({ siteId: b.siteId });
    await expect(
        sites.getPublicationByHostname(b.hostname),
    ).resolves.toMatchObject({ siteId: b.siteId });
    await expect(siteOriginOf(b.ctx.organizationId)).resolves.toBe(
        `https://${b.hostname}`,
    );
}

async function expectNotServed(b: Business) {
    for (const read of [
        sites.getPublicationBySubdomain(b.subdomain),
        sites.getPublicationByHostname(b.hostname),
        sites.getPublicationBySiteId(b.siteId),
        previews.resolve(b.previewToken),
        resolveTestRelease(b.testHost, b.testToken),
        moved(b.oldAddress),
    ]) {
        await expect(read).rejects.toMatchObject({ status: 404 });
    }
    await expect(siteOriginOf(b.ctx.organizationId)).resolves.toBeNull();
    await expect(
        siteOriginOf(b.ctx.organizationId, { siteId: b.siteId }),
    ).resolves.toBeNull();
}

describe('"Use my own website" (DEC-296 B)', () => {
    it("serves the site everywhere while off", async () => {
        const b = await business();
        await expectServed(b);
        await expect(previews.resolve(b.previewToken)).resolves.toMatchObject({
            siteId: b.siteId,
        });
        await expect(
            resolveTestRelease(b.testHost, b.testToken),
        ).resolves.toMatchObject({ siteId: b.siteId });
        await expect(moved(b.oldAddress)).resolves.toEqual({
            to: `https://${b.hostname}`,
        });
        const view = await sites.getSite(b.ctx, b.siteId);
        expect(view.usesOwnWebsite).toBe(false);
        expect(view.ownWebsiteOffered).toBe(true);
    });

    it("serves the site on no host and hands out no link while on", async () => {
        const b = await business();
        await expect(setUsesOwnWebsite(b.ctx, true)).resolves.toEqual({
            usesOwnWebsite: true,
        });
        await expectNotServed(b);
        const view = await sites.getSite(b.ctx, b.siteId);
        expect(view.usesOwnWebsite).toBe(true);
        // A share picture still takes the site's look; it links to nothing.
        await expect(
            sites.getPublicationBySiteId(b.siteId, { ownWebsiteToo: true }),
        ).resolves.toMatchObject({ siteId: b.siteId });
    });

    it("queues the pages on each change, and serves again once off", async () => {
        const b = await business();
        await setUsesOwnWebsite(b.ctx, true);
        if (!isRlsTestMode()) {
            expect(await revalidations(b.siteId)).toHaveLength(1);
        }
        // The same answer again changes nothing and queues nothing.
        await setUsesOwnWebsite(b.ctx, true);
        await setUsesOwnWebsite(b.ctx, false);
        if (!isRlsTestMode()) {
            expect(await revalidations(b.siteId)).toHaveLength(2);
        }
        await expectServed(b);
    });

    it("still publishes while on, and the new version is not served", async () => {
        const b = await business();
        await setUsesOwnWebsite(b.ctx, true);
        await expect(sites.publishSite(b.ctx, b.siteId)).resolves.toBeDefined();
        await expect(
            sites.getPublicationBySubdomain(b.subdomain),
        ).rejects.toMatchObject({ status: 404 });
    });

    it("refuses anyone but an owner or admin", async () => {
        const b = await business();
        await expect(
            setUsesOwnWebsite({ ...b.ctx, role: "MEMBER" }, true),
        ).rejects.toBeInstanceOf(ForbiddenException);
        await expect(
            setUsesOwnWebsite({ ...b.ctx, role: "ADMIN" }, true),
        ).resolves.toEqual({ usesOwnWebsite: true });
    });

    it("refuses to turn on without the storefront API, and always turns off", async () => {
        const b = await business();
        await setUsesOwnWebsite(b.ctx, true);
        await prisma.featureFlagOverride.updateMany({
            where: {
                organizationId: b.ctx.organizationId,
                flagKey: "API_STOREFRONT",
            },
            data: { enabled: false },
        });
        const view = await sites.getSite(b.ctx, b.siteId);
        expect(view.ownWebsiteOffered).toBe(false);
        await expect(setUsesOwnWebsite(b.ctx, false)).resolves.toEqual({
            usesOwnWebsite: false,
        });
        await expect(setUsesOwnWebsite(b.ctx, true)).rejects.toMatchObject({
            status: 409,
            response: { details: { reason: "storefront_api_off" } },
        });
        await expectServed(b);
    });

    it("changes only the caller's own business", async () => {
        const a = await business();
        const other = await business();
        await setUsesOwnWebsite(other.ctx, true);
        await expectServed(a);
        await expectNotServed(other);
    });
});
