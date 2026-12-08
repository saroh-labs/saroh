import type { BagItem } from "../shop/bag-store";
import type { AccountOrderLine } from "./model";

/**
 * Which lines of a past order Order again puts back (plan 2026-12-07-001
 * U13): only products still offered here (`offered`, U2), by listing,
 * option and quantity. Never a price: the bag re-quotes. A plain module,
 * so the order's page works it out on the server.
 */

/** What Order again puts in the bag, and how many lines it leaves out. */
export interface OrderAgainPick {
    items: BagItem[];
    missing: number;
}

export function orderAgainPick(lines: AccountOrderLine[]): OrderAgainPick {
    const items: BagItem[] = [];
    for (const line of lines) {
        if (line.kind !== "product" || line.offered !== true || !line.listingId)
            continue;
        items.push({
            listingId: line.listingId,
            variantId: line.variantId ?? null,
            quantity: line.quantity,
        });
    }
    return { items, missing: lines.length - items.length };
}

/** "1 item isn't sold here any more, so it isn't in your bag." */
export function orderAgainNote(pick: OrderAgainPick): string {
    if (pick.items.length === 0) {
        return "None of these are sold here any more.";
    }
    return pick.missing === 1
        ? "1 item isn't sold here any more, so it isn't in your bag."
        : `${pick.missing} items aren't sold here any more, so they aren't in your bag.`;
}
