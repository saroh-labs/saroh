/**
 * Website › Member account (DEC-312, DEC-316) against a real Postgres:
 * who may change it (Owner and Admin, never Staff), and that a member's
 * account leaves out what the business turned off, on the API.
 *
 * Runs in the integration project (TEST_DATABASE_URL).
 */
import {
    ConflictException,
    ForbiddenException,
    NotFoundException,
} from "@nestjs/common";
import { prisma } from "@saroh/database";

import type { OrganizationContext } from "../../common/types/organization-context";
import { AccountHomeService } from "../site-accounts/account-home.service";
import { AccountInvoicesService } from "../site-accounts/account-invoices.controller";
import { AccountPlanService } from "../site-accounts/account-plan.service";
import { MemberAccountService } from "./member-account.service";

const service = new MemberAccountService();
const home = new AccountHomeService();
// Neither is reached while the part is hidden: the switch answers first.
const invoices = new AccountInvoicesService({} as never);
const plan = new AccountPlanService({} as never);
const tag = `${process.pid}-${Date.now()}`;

let owner: OrganizationContext;
let admin: OrganizationContext;
let staff: OrganizationContext;
let member: { organizationId: string; contactId: string; accountId: string };

beforeAll(async () => {
    const users = await Promise.all(
        ["owner", "admin", "staff"].map((who) =>
            prisma.user.create({
                data: {
                    email: `member-account-${who}-${tag}@example.com`,
                    name: who,
                },
            }),
        ),
    );
    const org = await prisma.organization.create({
        data: { name: "Ironworks", slug: `member-account-${tag}` },
    });
    const roles = ["OWNER", "ADMIN", "MEMBER"] as const;
    await prisma.membership.createMany({
        data: users.map((u, i) => ({
            organizationId: org.id,
            userId: u.id,
            role: roles[i],
        })),
    });
    [owner, admin, staff] = users.map((u, i) => ({
        organizationId: org.id,
        userId: u.id,
        role: roles[i],
    }));
    const contact = await prisma.contact.create({
        data: {
            organizationId: org.id,
            firstName: "Kabir",
            email: `kabir-${tag}@example.com`,
        },
    });
    const account = await prisma.customerAccount.create({
        data: {
            organizationId: org.id,
            contactId: contact.id,
            email: `kabir-${tag}@example.com`,
            // A verified email, as the migrated schema's CHECK asks.
            emailVerifiedAt: new Date(),
        },
    });
    member = {
        organizationId: org.id,
        contactId: contact.id,
        accountId: account.id,
    };
    const day = 24 * 60 * 60 * 1000;
    await prisma.visit.createMany({
        data: [1, 3, 40].map((d) => ({
            organizationId: org.id,
            contactId: contact.id,
            at: new Date(Date.now() - d * day),
            how: "STAFF",
            markedByUserId: users[2].id,
        })),
    });
});

describe("who may change it", () => {
    it("reads everything on with no row, the Recommended setup", async () => {
        const view = await service.read(owner);
        expect(view.settings).toEqual(view.recommended);
        expect(Object.values(view.settings).every(Boolean)).toBe(true);
        expect(view.canChange).toBe(true);
    });

    it("lets Owner and Admin change it", async () => {
        expect(
            (await service.update(owner, { visits: false })).settings.visits,
        ).toBe(false);
        expect(
            (await service.update(admin, { visits: true })).settings.visits,
        ).toBe(true);
    });

    it("lets Staff read it, and refuses their change", async () => {
        expect((await service.read(staff)).canChange).toBe(false);
        await expect(
            service.update(staff, { invoices: false }),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect((await service.read(owner)).settings.invoices).toBe(true);
    });
});

describe("the member's account leaves out what is off", () => {
    afterEach(async () => {
        await service.update(owner, {
            membership: true,
            visits: true,
            packs: true,
            invoices: true,
            payOnline: true,
        });
    });

    it("sends visits, only when they came, and none when off", async () => {
        const on = await home.home(member);
        expect(on.visits).toMatchObject({ ok: true });
        const value = on.visits?.ok ? on.visits.value : null;
        expect(value?.last30).toBe(2);
        expect(value?.visits).toHaveLength(3);
        // Never who marked it or how.
        expect(JSON.stringify(on.visits)).not.toMatch(/markedBy|STAFF/);

        await service.update(owner, { visits: false });
        expect((await home.home(member)).visits).toBeNull();
    });

    it("hides membership, packs and invoices on Home and their own routes", async () => {
        await service.update(owner, {
            membership: false,
            packs: false,
            invoices: false,
        });
        const h = await home.home(member);
        expect(h.plan).toEqual({ ok: true, value: null });
        expect(h.classes).toEqual({ ok: true, value: null });
        expect(h.invoicesDue).toEqual({ ok: true, value: [] });
        expect(await home.receipts(member)).toEqual([]);
        expect(await invoices.list(member)).toEqual([]);
        await expect(invoices.payLink(member, "any")).rejects.toBeInstanceOf(
            NotFoundException,
        );
        const tab = await plan.tab(member);
        expect(tab.subscriptions).toEqual({ ok: true, value: [] });
        expect(tab.packs).toEqual({ ok: true, value: [] });
        await expect(plan.cancel(member, "any")).rejects.toBeInstanceOf(
            NotFoundException,
        );
    });

    it("refuses Pay when Pay what's due online is off", async () => {
        await service.update(owner, { payOnline: false });
        await expect(invoices.payLink(member, "any")).rejects.toBeInstanceOf(
            ConflictException,
        );
    });
});
