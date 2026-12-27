import type { PrismaClient } from "@saroh/database";

import { normalisePhone } from "../modules/customer-workspace/duplicates";
import type { StoreLinkOutcome } from "../modules/customer-workspace/link-store-customer";
import { linkStoreCustomer } from "../modules/customer-workspace/link-store-customer";
import {
    bareIsIndianIn,
    contactsWithPhone,
    lockWalkInPhone,
    storeCustomerByPhone,
} from "../modules/orders/walk-in-customer";

/**
 * The one-off backfill for DEC-316: every store customer, and every old
 * walk-in order with a phone, linked by the rule payments now use
 * (`link-store-customer.ts`): by email, else the one contact with the
 * phone, else a new contact. Several contacts with the phone: left.
 *
 * - **Store customers** who paid (an order PAID or REFUNDED, the rule the
 *   Customers list counts by) and have no link.
 * - **Walk-in orders** (no store customer) that kept a phone, from before
 *   B13b or a phone several contacts share: given the storefront's
 *   customer with that phone (found or made, named from the order), which
 *   is then linked by the same rule.
 *
 * Small batches, each its own transaction, walked by a cursor so the ones
 * left are not read again. Safe to run twice: what it linked is no longer a
 * candidate, and what it left it leaves again without writing.
 */
export interface LinkCounts {
    email: number;
    phone: number;
    made: number;
    several: number;
    held: number;
    skipped: number;
}

export interface CustomerLinksReport {
    customers: LinkCounts;
    orders: LinkCounts;
}

const PAID = ["PAID", "REFUNDED"];
const BATCH = { timeout: 60_000, maxWait: 10_000 } as const;

const zero = (): LinkCounts => ({
    email: 0,
    phone: 0,
    made: 0,
    several: 0,
    held: 0,
    skipped: 0,
});

function count(into: LinkCounts, outcome: StoreLinkOutcome): void {
    // Linked meanwhile (a payment), or the order's phone found a customer
    // someone already stands for: linked, as by phone.
    if (outcome === "already-linked") into.phone += 1;
    else into[outcome] += 1;
}

type Cursor = { id: string; createdAt: Date } | undefined;
const after = (c: Cursor) =>
    c
        ? {
              OR: [
                  { createdAt: { gt: c.createdAt } },
                  { createdAt: c.createdAt, id: { gt: c.id } },
              ],
          }
        : {};

export async function backfillCustomerLinks(
    db: PrismaClient,
    opts: {
        dryRun?: boolean;
        batchSize?: number;
        /** One business only (a first run, or a test). */
        organizationId?: string;
    } = {},
): Promise<CustomerLinksReport> {
    const size = opts.batchSize ?? 50;
    const report: CustomerLinksReport = { customers: zero(), orders: zero() };

    let cursor: Cursor;
    for (;;) {
        const batch = await db.customer.findMany({
            where: {
                organizationId: opts.organizationId ?? { not: null },
                identityLinks: { none: {} },
                orders: { some: { paymentStatus: { in: PAID } } },
                ...after(cursor),
            },
            select: { id: true, createdAt: true, organizationId: true },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            take: size,
        });
        if (batch.length === 0) break;
        cursor = batch[batch.length - 1];
        if (opts.dryRun) {
            report.customers.skipped += batch.length;
        } else {
            const outcomes = await db.$transaction(async (tx) => {
                const out: StoreLinkOutcome[] = [];
                for (const c of batch) {
                    // The query asked for a business.
                    if (!c.organizationId) continue;
                    out.push(
                        await linkStoreCustomer(tx, {
                            organizationId: c.organizationId,
                            customerId: c.id,
                            reason: "BACKFILL",
                        }),
                    );
                }
                return out;
            }, BATCH);
            for (const o of outcomes) count(report.customers, o);
        }
        if (batch.length < size) break;
    }

    let orderCursor: Cursor;
    for (;;) {
        const batch: {
            id: string;
            createdAt: Date;
            organizationId: string | null;
            storeId: string;
            walkInName: string | null;
            walkInPhone: string | null;
        }[] = await db.order.findMany({
            where: {
                organizationId: opts.organizationId ?? { not: null },
                customerId: null,
                walkInPhone: { not: null },
                ...after(orderCursor),
            },
            select: {
                id: true,
                createdAt: true,
                organizationId: true,
                storeId: true,
                walkInName: true,
                walkInPhone: true,
            },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            take: size,
        });
        if (batch.length === 0) break;
        orderCursor = batch[batch.length - 1];
        if (opts.dryRun) {
            report.orders.skipped += batch.length;
        } else {
            const outcomes = await db.$transaction(async (tx) => {
                const out: StoreLinkOutcome[] = [];
                for (const o of batch) {
                    const { organizationId, walkInPhone: phone } = o;
                    if (!organizationId || !phone) continue;
                    // Outside India a bare number is never read as Indian.
                    const indian = await bareIsIndianIn(tx, organizationId);
                    const key = normalisePhone(phone, indian);
                    if (!key) {
                        out.push("skipped");
                        continue;
                    }
                    await lockWalkInPhone(tx, organizationId, key);
                    const holders = await contactsWithPhone(
                        tx,
                        organizationId,
                        key,
                        indian,
                    );
                    if (holders.length > 1) {
                        out.push("several");
                        continue;
                    }
                    const customer = await storeCustomerByPhone(tx, {
                        storeId: o.storeId,
                        organizationId,
                        key,
                        name: o.walkInName,
                        phone,
                        bareIsIndian: indian,
                    });
                    await tx.order.update({
                        where: { id: o.id },
                        data: { customerId: customer.id },
                    });
                    out.push(
                        await linkStoreCustomer(tx, {
                            organizationId,
                            customerId: customer.id,
                            reason: "BACKFILL",
                        }),
                    );
                }
                return out;
            }, BATCH);
            for (const o of outcomes) count(report.orders, o);
        }
        if (batch.length < size) break;
    }
    return report;
}

/** One line per part, counts only: never a name, phone or business. */
export function reportLines(r: CustomerLinksReport, dryRun: boolean): string[] {
    if (dryRun) {
        return [
            `store customers to link: ${r.customers.skipped}`,
            `walk-in orders with a phone to link: ${r.orders.skipped}`,
            "dry run, nothing written; run with --apply",
        ];
    }
    const line = (what: string, c: LinkCounts) =>
        `${what}: linked by email ${c.email}, by phone ${c.phone}, new contacts ${c.made}; left: several contacts share the phone ${c.several}, a site account guards the match ${c.held}, no email or phone ${c.skipped}`;
    return [
        line("store customers", r.customers),
        line("walk-in orders", r.orders),
    ];
}
