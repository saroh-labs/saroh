import type { AccountTrackStep } from "../account/model";
import type { GstOnPrice } from "../lib/gst-price";
import type { NoticeReach } from "../lib/told";

/**
 * What a placed order's page reads (round-2 P4), at `/shop/order/<ref>`,
 * drawn by `LookOrderPlaced` for every look and Classic (DEC-289): the
 * API's answer, and the few words and the address that page and the
 * checkout share.
 */

export interface OrderConfirmationLine {
    name: string;
    variant: string | null;
    quantity: number;
    amount: string;
    /**
     * The GST in or on the line's whole amount; null for none. Absent from
     * an older API.
     */
    gst?: GstOnPrice | null;
}

/** What the API sends for a placed order (`checkout-confirmation.ts`). */
export interface OrderConfirmationData {
    orderNumber: string;
    placedAt: string;
    currency: string;
    lines: OrderConfirmationLine[];
    subtotal: string;
    delivery: string | null;
    discount: string | null;
    /** The code that took the discount off, "SAVE10"; absent or null without one. */
    discountCode?: string | null;
    total: string;
    fulfilment: {
        type: string;
        label: string;
        /** `hours` (UX-025): when the place is open; absent when not set. */
        pickup: {
            name: string;
            address: string | null;
            hours?: string | null;
        } | null;
        deliverTo: { name: string | null; lines: string[] } | null;
    };
    refunded: boolean;
    /**
     * Placed to be paid at the handover and not paid yet: "Pay when you
     * collect" or "Pay on delivery". Null once paid, or paid online.
     */
    toPay: string | null;
    /**
     * Paid online at the checkout and not refunded (DEC-181): the page
     * then counts the visit's `site.paid` step. Absent from an older API.
     */
    paidOnline?: boolean;
    /** How they hear about it; absent from an older API: nothing promised. */
    reach?: NoticeReach | null;
    /** The address an email goes to: the account's own. */
    email?: string | null;
    /**
     * Where it stands (U2): the order's steps, as the account's Track words
     * them. Absent from an older API, and then no progress line is drawn.
     */
    steps?: AccountTrackStep[];
    /**
     * The GSTIN they gave at checkout for this order's invoice (U1); null
     * or absent without one.
     */
    gstin?: string | null;
}

/**
 * The page's read, as the site's server answers it:
 * - signed-out: no session here, or it ended — the order is shown only to
 *   whoever placed it, signed in;
 * - missing: not theirs, not placed, or no such order (one answer for all);
 * - unavailable: the API couldn't be asked.
 */
export type OrderConfirmationLookup =
    | { ok: true; order: OrderConfirmationData }
    | { ok: false; reason: "signed-out" | "missing" | "unavailable" };

/** "You'll pay at pick-up.", said where it is placed. */
export function toPayLead(toPay: string): string {
    return toPay === "Pay on delivery"
        ? "You'll pay when your order is delivered."
        : "You'll pay at pick-up.";
}

/** Where a placed order's confirmation lives, on the business's site. */
export function orderConfirmationHref(orderId: string): string {
    return `/shop/order/${encodeURIComponent(orderId)}`;
}
