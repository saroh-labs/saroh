import type { Prisma } from "@saroh/database";

import type { ItemCap } from "../billing/item-limits";
import { assertItemRoom } from "../billing/item-limits";
import { planMeter } from "../billing/metering.service";

/**
 * The catalogue row that caps payment accounts connected at once (DEC-091):
 * Free connects one provider per category, and payments is the only
 * category where a business could hold two (messaging is one per channel).
 */
export const PAYMENT_ACCOUNTS_ROW = "payment-accounts";

/** The plan's cap, or null when nothing caps them (`itemCap`). */
export function paymentAccountsCap(
    organizationId: string,
): Promise<ItemCap | null> {
    return planMeter.itemCap(organizationId, PAYMENT_ACCOUNTS_ROW);
}

/**
 * Refuse (403 `PLAN_LIMIT_REACHED`) connecting `provider` while the
 * business already has the cap's worth of OTHER providers connected.
 * Re-entering the keys of one already connected adds nothing, so it always
 * passes (ADR-003: renewals charge through it); a business past the cap
 * after a move down keeps every one it has.
 */
export async function assertPaymentAccountRoom(
    db: Pick<Prisma.TransactionClient, "merchantPaymentProvider">,
    cap: ItemCap | null,
    organizationId: string,
    provider: string,
): Promise<void> {
    if (!cap) return;
    const connected = await db.merchantPaymentProvider.findMany({
        where: { organizationId, status: "CONNECTED" },
        select: { provider: true },
    });
    const others = connected.filter((r) => r.provider !== provider).length;
    assertItemRoom(cap, others, others === connected.length ? 1 : 0);
}
