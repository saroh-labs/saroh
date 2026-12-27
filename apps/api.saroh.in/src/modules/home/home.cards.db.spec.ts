/**
 * DEC-310's Home additions through the whole Home read, against a real
 * Postgres: an owner gets Money in this week (a credit note takes its
 * refund off, a pay-link payment is online, cash is at the place, dollars
 * stay dollars) and the ranked Needs you with the customer's phone; a
 * staff member and a role without `payment:read` get no `money` and no
 * amount anywhere new; a role without `contact:read` gets no phone; a
 * Reviewer's Home is exactly what it was; another business's money and
 * customers never count.
 *
 * Runs in the integration project (TEST_DATABASE_URL), plain and under
 * TEST_RLS=on.
 */
import { prisma } from "@saroh/database";

import type { ModuleAvailabilityService } from "../capabilities/module-availability.service";
import type { OrgAction } from "../organizations/organization-actions";
import type { HomeInput, HomeModel } from "./home-model";
import { readPhones } from "./home-ranked";
import { HomeService } from "./home.service";

const tag = `${process.pid}-${Date.now()}`;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
let n = 0;

const availability = {
    listViews: () =>
        Promise.resolve(
            ["PAYMENTS", "APPOINTMENTS", "COMMERCE", "INSIGHTS"].map((key) => ({
                key,
                label: key,
                readiness: "ACTIVE",
                blockers: [],
            })),
        ),
} as unknown as ModuleAvailabilityService;
const home = new HomeService(availability, prisma);

let orgId = "";
let otherOrgId = "";
let overdueId = "";
let theirOverdueId = "";
let staffUserId = "";

async function business(name: string) {
    return (
        await prisma.organization.create({
            data: { name, slug: `home-cards-${n++}-${tag}` },
        })
    ).id;
}

/** A bill paid in full a minute ago, by `method`. */
async function paid(
    organizationId: string,
    total: string,
    method: string,
    currency = "INR",
) {
    const at = new Date(Date.now() - MINUTE);
    const inv = await prisma.invoice.create({
        data: {
            organizationId,
            number: `HC-${n++}-${tag}`,
            status: "PAID",
            currency,
            subtotal: total,
            total,
            issuedAt: at,
            paidAt: at,
            paidCents: Math.round(Number(total) * 100),
        },
    });
    await prisma.invoicePayment.create({
        data: {
            organizationId,
            invoiceId: inv.id,
            amountCents: Math.round(Number(total) * 100),
            currency,
            method,
            receivedAt: at,
        },
    });
    return inv.id;
}

async function overdue(organizationId: string, phone: string) {
    const contact = await prisma.contact.create({
        data: {
            organizationId,
            email: `farah-${n++}-${tag}@example.com`,
            firstName: "Farah",
            lastName: "Khan",
            phone,
        },
    });
    return (
        await prisma.invoice.create({
            data: {
                organizationId,
                number: `HC-${n++}-${tag}`,
                status: "ISSUED",
                currency: "INR",
                subtotal: "4800.00",
                total: "4800.00",
                billToName: "Farah Khan",
                contactId: contact.id,
                issuedAt: new Date(Date.now() - 20 * DAY),
                dueAt: new Date(Date.now() - 5 * DAY),
            },
        })
    ).id;
}

const owner = (): HomeInput => ({
    organizationId: orgId,
    userId: "user_owner",
    organizationRole: "OWNER",
});

const holding = (actions: OrgAction[], userId = "user_member"): HomeInput => ({
    organizationId: orgId,
    userId,
    organizationRole: "MEMBER",
    organizationActions: new Set(actions),
});

/** Every amount the DEC-310 fields carry, flattened. */
function newAmounts(model: HomeModel): unknown[] {
    return (model.needsRanked ?? []).flatMap((r) => [
        r.amountMinor,
        r.currency,
    ]);
}

beforeAll(async () => {
    orgId = await business("Glow Studio");
    otherOrgId = await business("Elsewhere");

    // ₹1,000 cash with ₹200 handed back on a credit note: ₹800 kept.
    const cash = await paid(orgId, "1000.00", "CASH");
    await prisma.invoice.create({
        data: {
            organizationId: orgId,
            number: `HC-CN-${n++}-${tag}`,
            kind: "CREDIT_NOTE",
            status: "ISSUED",
            currency: "INR",
            subtotal: "200.00",
            total: "200.00",
            relatedInvoiceId: cash,
            issuedAt: new Date(Date.now() - MINUTE),
        },
    });
    // ₹600 through the pay link: online.
    await paid(orgId, "600.00", "ONLINE");
    // $10: its own currency.
    await paid(orgId, "10.00", "CARD", "USD");
    overdueId = await overdue(orgId, "+91 98200 00001");

    // Another business, the same minute.
    await paid(otherOrgId, "9999.00", "CASH");
    theirOverdueId = await overdue(otherOrgId, "+91 98200 00002");

    const u = await prisma.user.create({
        data: { email: `home-cards-staff-${tag}@example.com`, name: "Riya" },
    });
    await prisma.membership.create({
        data: { organizationId: orgId, userId: u.id, role: "MEMBER" },
    });
    staffUserId = u.id;
});

afterAll(async () => {
    await prisma.$disconnect();
});

describe("Home DEC-310 additions (DB)", () => {
    it("gives an owner this week's money, refunds taken off, online apart from at the place", async () => {
        const model = await home.build(owner());
        expect(model.unavailable).toEqual([]);
        const money = model.money;
        expect(money).toBeTruthy();
        expect(money?.currencies.map((c) => c.currency)).toEqual([
            "INR",
            "USD",
        ]);
        const inr = money?.currencies[0];
        expect(inr?.today.amountMinor).toBe(140_000);
        expect(inr?.today.payments).toBe(2);
        expect(inr?.soFar.amountMinor).toBe(140_000);
        expect(inr?.online).toEqual({ amountMinor: 60_000, payments: 1 });
        expect(inr?.atPlace).toEqual({ amountMinor: 80_000, payments: 1 });
        // The middle of ₹800 and ₹600 by percentile_disc: ₹600.
        expect(inr?.usualBill).toMatchObject({
            amountMinor: 60_000,
            payments: 2,
        });
        const todayAt = inr?.days.findIndex((d, i, all) =>
            all.slice(i + 1).every((x) => x === null),
        );
        expect(inr?.days[todayAt ?? 0]).toBe(140_000);
        expect(money?.currencies[1].today.amountMinor).toBe(1_000);
        // Another business's ₹9,999 is nowhere.
        expect(JSON.stringify(money)).not.toContain("999900");
    });

    it("leads with the business's own currency, not the first in the alphabet", async () => {
        const mixed = await business("Two currencies");
        await prisma.organization.update({
            where: { id: mixed },
            data: { currency: "INR" },
        });
        await paid(mixed, "40.00", "ONLINE", "AED");
        await paid(mixed, "900.00", "ONLINE");
        const model = await home.build({ ...owner(), organizationId: mixed });
        expect(model.money?.currencies.map((c) => c.currency)).toEqual([
            "INR",
            "AED",
        ]);
        expect(model.going?.fourWeeks?.sales.map((s) => s.currency)).toEqual([
            "INR",
            "AED",
        ]);
    });

    it("ranks the overdue bill first, today, with its amount and the customer's phone", async () => {
        const model = await home.build(owner());
        const first = model.needsRanked?.[0];
        expect(first).toMatchObject({
            id: `PAYMENTS_OVERDUE_INVOICES:${overdueId}`,
            kind: "BILLS",
            when: "today",
            notUrgent: false,
            amountMinor: 480_000,
            phone: "+91 98200 00001",
        });
        // Every field DEC-171 sends is still there.
        expect(model.needGroups?.find((g) => g.kind === "BILLS")).toBeTruthy();
        expect(model.needs.length).toBeGreaterThan(0);
        expect(model.tiles).toBeDefined();
    });

    it("gives a staff member no money card and no amounts", async () => {
        const model = await home.build(
            holding(
                ["booking:read", "contact:read", "store:read"],
                staffUserId,
            ),
        );
        expect(model.view).toBe("staff");
        expect(model).not.toHaveProperty("money");
        expect(newAmounts(model).every((v) => v === null)).toBe(true);
        expect(model.going?.fourWeeks).toBeUndefined();
    });

    it("gives a role without payment:read no money card, no amounts and, without contact:read, no phone", async () => {
        const model = await home.build(holding(["invoice:read"]));
        expect(model.view).toBe("business");
        expect(model).not.toHaveProperty("money");
        expect(model.going?.fourWeeks).toBeUndefined();
        const bill = model.needsRanked?.find((r) => r.kind === "BILLS");
        expect(bill).toBeTruthy();
        expect(bill?.amountMinor).toBeNull();
        expect(bill?.currency).toBeNull();
        expect(bill).not.toHaveProperty("phone");
    });

    it("leaves a Reviewer's Home exactly as it was", async () => {
        const model = await home.build({
            organizationId: orgId,
            userId: staffUserId,
            organizationRole: "REVIEWER",
        });
        expect(Object.keys(model).sort()).toEqual(
            [
                "actions",
                "hasAnyModule",
                "lastDay",
                "needs",
                "needsTotal",
                "ordersInProgress",
                "reviews",
                "today",
                "unavailable",
                "upcoming",
                "view",
            ].sort(),
        );
    });

    it("never reads another business's customer phone", async () => {
        const phones = await readPhones(prisma, orgId, [
            {
                id: `PAYMENTS_OVERDUE_INVOICES:${theirOverdueId}`,
                code: "PAYMENTS_OVERDUE_INVOICES",
            } as never,
        ]);
        expect(phones.size).toBe(0);
    });
});
