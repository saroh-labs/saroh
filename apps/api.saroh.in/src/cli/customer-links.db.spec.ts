/**
 * DEC-316's one-off backfill against a real Postgres (local saroh-test
 * only): old paying store customers and walk-in orders with a phone are
 * linked by email, else the one contact with the phone, else a new
 * contact; a phone two contacts share is left; a second run changes
 * nothing. Runs in the integration project (TEST_DATABASE_URL).
 */
import { prisma } from "@saroh/database";

import { backfillCustomerLinks } from "./customer-links";

const tag = `${process.pid}-${Date.now()}`;

describe("customer links backfill (DB, DEC-316)", () => {
    let orgId = "";
    let storeId = "";
    let productId = "";
    let n = 0;

    const contact = (email: string, phone: string | null = null) =>
        prisma.contact.create({
            data: { organizationId: orgId, email, phone, firstName: "Asha" },
        });
    const customer = (email: string, phone: string | null = null) =>
        prisma.customer.create({
            data: {
                storeId,
                organizationId: orgId,
                email,
                phone,
                firstName: "Asha",
                lastName: "Rao",
            },
        });
    const order = (
        over: {
            customerId?: string | null;
            paymentStatus?: string;
            walkInName?: string;
            walkInPhone?: string;
        } = {},
    ) =>
        prisma.order.create({
            data: {
                storeId,
                organizationId: orgId,
                orderId: `ORD-${tag}-${++n}`,
                subtotal: "100",
                total: "100",
                currency: "INR",
                paymentStatus: "PAID",
                ...over,
                items: { create: { productId, quantity: 1, price: "100" } },
            },
        });
    const linkOf = (customerId: string) =>
        prisma.customerIdentityLink.findMany({
            where: { customerId },
            select: { contactId: true, reason: true, matchedOn: true },
        });

    beforeAll(async () => {
        orgId = (
            await prisma.organization.create({
                data: { name: "Ironworks Gym", slug: `links-${tag}` },
            })
        ).id;
        storeId = (
            await prisma.store.create({
                data: {
                    name: "Ironworks shop",
                    slug: `links-shop-${tag}`,
                    organizationId: orgId,
                },
            })
        ).id;
        productId = (
            await prisma.product.create({
                data: {
                    storeId,
                    organizationId: orgId,
                    name: "Protein bar",
                    slug: `links-bar-${tag}`,
                    price: "100",
                },
            })
        ).id;
    });

    it("outside India never reads a number without a code as Indian", async () => {
        const abroad = (
            await prisma.organization.create({
                data: {
                    name: "Harbour Gym",
                    slug: `links-abroad-${tag}`,
                    edition: "GLOBAL",
                },
            })
        ).id;
        const shop = (
            await prisma.store.create({
                data: {
                    name: "Harbour shop",
                    slug: `links-abroad-shop-${tag}`,
                    organizationId: abroad,
                },
            })
        ).id;
        const indian = await prisma.customer.create({
            data: {
                storeId: shop,
                organizationId: abroad,
                email: `abroad-${tag}@example.com`,
                phone: "+91 98000 00301",
            },
        });
        const walkIn = await prisma.order.create({
            data: {
                storeId: shop,
                organizationId: abroad,
                orderId: `ORD-${tag}-abroad`,
                subtotal: "100",
                total: "100",
                currency: "USD",
                walkInName: "Zoe",
                walkInPhone: "98000 00301",
            },
        });
        await backfillCustomerLinks(prisma, { organizationId: abroad });
        const { customerId } = await prisma.order.findUniqueOrThrow({
            where: { id: walkIn.id },
            select: { customerId: true },
        });
        expect(customerId).not.toBeNull();
        expect(customerId).not.toBe(indian.id);
    });

    it("links by email, by phone and by a new contact, leaves a shared phone, and changes nothing the second time", async () => {
        const meher = await contact(`meher-${tag}@example.com`);
        const byEmail = await customer(`meher-${tag}@example.com`);
        await order({ customerId: byEmail.id });

        const kavya = await contact(
            `kavya-${tag}@example.com`,
            "+919800000201",
        );
        const byPhone = await customer(
            `phone+a${tag}@phone.invalid`,
            "98000 00201",
        );
        await order({ customerId: byPhone.id, paymentStatus: "REFUNDED" });

        const fresh = await customer(`new-${tag}@example.com`);
        await order({ customerId: fresh.id });

        await contact(`twin1-${tag}@example.com`, "+919800000202");
        await contact(`twin2-${tag}@example.com`, "+919800000202");
        const shared = await customer(
            `shared-${tag}@example.com`,
            "+919800000202",
        );
        await order({ customerId: shared.id });

        const unpaid = await customer(`unpaid-${tag}@example.com`);
        await order({ customerId: unpaid.id, paymentStatus: "UNPAID" });

        const walkInKavya = await order({
            customerId: null,
            walkInName: "Kavya",
            walkInPhone: "+91 98000 00201",
        });
        const walkInNew = await order({
            customerId: null,
            walkInName: "Zoya Sen",
            walkInPhone: "+91 98000 00203",
        });
        const walkInShared = await order({
            customerId: null,
            walkInName: "Twin",
            walkInPhone: "98000 00202",
        });

        const dry = await backfillCustomerLinks(prisma, {
            dryRun: true,
            organizationId: orgId,
        });
        expect(dry.customers.skipped).toBe(4);
        expect(dry.orders.skipped).toBe(3);
        expect(await linkOf(byEmail.id)).toEqual([]);

        const first = await backfillCustomerLinks(prisma, {
            organizationId: orgId,
            batchSize: 2,
        });
        expect(first.customers).toEqual({
            email: 1,
            phone: 1,
            made: 1,
            several: 1,
            held: 0,
            skipped: 0,
        });
        expect(first.orders).toEqual({
            // Kavya's walk-in found her store customer, linked above.
            email: 0,
            phone: 1,
            made: 1,
            several: 1,
            held: 0,
            skipped: 0,
        });
        expect(await linkOf(byEmail.id)).toEqual([
            { contactId: meher.id, reason: "BACKFILL", matchedOn: "EMAIL" },
        ]);
        expect(await linkOf(byPhone.id)).toEqual([
            { contactId: kavya.id, reason: "BACKFILL", matchedOn: "PHONE" },
        ]);
        expect(await linkOf(fresh.id)).toEqual([
            expect.objectContaining({ reason: "BACKFILL", matchedOn: null }),
        ]);
        expect(await linkOf(shared.id)).toEqual([]);
        expect(await linkOf(unpaid.id)).toEqual([]);

        const read = (id: string) =>
            prisma.order.findUniqueOrThrow({
                where: { id },
                select: { customerId: true },
            });
        expect((await read(walkInKavya.id)).customerId).toBe(byPhone.id);
        const zoya = (await read(walkInNew.id)).customerId;
        expect(zoya).not.toBeNull();
        const [zoyaLink] = await linkOf(zoya!);
        expect(
            await prisma.contact.findUniqueOrThrow({
                where: { id: zoyaLink!.contactId },
                select: { firstName: true, lastName: true, phone: true },
            }),
        ).toEqual({
            firstName: "Zoya",
            lastName: "Sen",
            phone: "+91 98000 00203",
        });
        expect((await read(walkInShared.id)).customerId).toBeNull();

        const contacts = await prisma.contact.count({
            where: { organizationId: orgId },
        });
        const second = await backfillCustomerLinks(prisma, {
            organizationId: orgId,
        });
        expect(second.customers).toEqual({
            email: 0,
            phone: 0,
            made: 0,
            several: 1,
            held: 0,
            skipped: 0,
        });
        expect(second.orders).toEqual({
            email: 0,
            phone: 0,
            made: 0,
            several: 1,
            held: 0,
            skipped: 0,
        });
        expect(
            await prisma.contact.count({ where: { organizationId: orgId } }),
        ).toBe(contacts);
    });
});
