"use server";

import type { OrderAgainPick } from "@saroh/site-blocks";
import { orderAgainPick } from "@saroh/site-blocks";

import { getOrder } from "@/lib/account-area";
import { siteOrigin } from "@/lib/origin";

/**
 * Order again from the Orders list (plan 2026-12-07-001 U13): the order's
 * lines still on sale here, read through the customer's session and the
 * signed relay as the order's page reads them, so another customer's order
 * is nothing. Only listings, options and quantities come back; the bag
 * re-quotes every price. Checks `Origin` first (`lib/origin.test.ts`).
 */
export async function orderAgainItems(
    ref: string,
): Promise<OrderAgainPick | null> {
    if (!(await siteOrigin())) return null;
    const id = typeof ref === "string" ? ref.trim() : "";
    if (!id || id.length > 64) return null;
    const lookup = await getOrder(id);
    return lookup.ok ? orderAgainPick(lookup.order.lines) : null;
}
