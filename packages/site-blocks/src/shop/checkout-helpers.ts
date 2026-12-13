import type {
    CheckoutQuote,
    DeliveryAddress,
    QuoteLine,
    ShopPayment,
    ShopWay,
} from "./api";
import { EMPTY_ADDRESS } from "./bag-address";

/**
 * What the bag drawer and `/checkout` share (DEC-289): the visit's draft,
 * why the place button is held, the note's print, and how long a payment
 * being confirmed is asked about. Kept from Classic's old in-sheet
 * checkout when plan U17 removed it.
 */

/** How often, and how long, the checkout asks whether the payment landed. */
export const STANDING_POLL_MS = 2_000;
export const STANDING_POLL_TRIES = 30;

/**
 * A note as the checkout's print carries it: a number that changes when
 * the note does, from which the note can't be read back.
 */
export function notePrint(note: string): number {
    let hash = 5381;
    for (let i = 0; i < note.length; i += 1) {
        hash = (Math.imul(hash, 33) ^ note.charCodeAt(i)) >>> 0;
    }
    return hash;
}

/** The most an order's note may run to: the API's own limit. */
export const MAX_ORDER_NOTE = 500;

/**
 * The lines asking for more than is left, and how many each can have
 * (UX-058): the bag is set to that, and says so, rather than holding the
 * button with no reason.
 */
export function overStock(
    lines: readonly QuoteLine[],
): { line: QuoteLine; left: number }[] {
    return lines.flatMap((line) =>
        line.state === "short" &&
        typeof line.available === "number" &&
        line.available > 0 &&
        line.quantity > line.available
            ? [{ line, left: line.available }]
            : [],
    );
}

/** "Only 1 left, so we've set your bag to 1." */
export function stockNotice(
    capped: readonly { line: QuoteLine; left: number }[],
): string | null {
    if (capped.length === 0) return null;
    if (capped.length === 1) {
        const { left } = capped[0];
        return `Only ${left} left, so we've set your bag to ${left}.`;
    }
    const each = capped
        .map(({ line, left }) => {
            const name = line.variantTitle
                ? `${line.name} (${line.variantTitle})`
                : line.name;
            return `${name} to ${left}`;
        })
        .join(", ");
    return `Fewer are left than you asked for, so we've set ${each}.`;
}

/**
 * Why the button is held, in a sentence beside it (UX-058): never a grey
 * button with no reason. Null when it can be placed, or while the quote
 * is still on its way.
 */
export function holdReason(input: {
    quote: CheckoutQuote | null;
    way: ShopWay | null;
    addressOk: boolean;
    /** What the address still lacks, when it is the phone and not a line. */
    addressNote?: string | null;
    payable: boolean;
}): string | null {
    const { quote, way } = input;
    if (!quote) return null;
    if (quote.lines.some((l) => l.state === "gone")) {
        return "Take out what's no longer sold to continue.";
    }
    if (quote.lines.some((l) => l.state === "sold-out")) {
        return "Take out what's sold out to continue.";
    }
    if (quote.lines.some((l) => l.state === "short")) {
        return "Fewer are left than you asked for. Lower the amount to continue.";
    }
    if (quote.ways.length === 0) return null; // said above the button already
    if (!way || quote.fulfilment !== way) {
        return "Choose how your order reaches you.";
    }
    if (!input.addressOk) {
        return input.addressNote ?? "Add the address to deliver to.";
    }
    if (!input.payable)
        return "This can't be paid for this way. Choose another.";
    return null;
}

/**
 * What the customer chose for the order, kept for the visit
 * (`bag-draft-store.ts`) and shared by the bag drawer and `/checkout`: a
 * page loaded again, a sign-in or a refused start finds the way and the
 * address as they were, and places the same bag under the same key (one
 * order, not a second).
 */
export interface BagDraft {
    way: ShopWay | null;
    /** How they'll pay; null until picked (the first offered then). */
    pay: ShopPayment | null;
    address: DeliveryAddress;
    /**
     * Where `address` came from, for a signed-in customer: `shown` while it
     * is their last delivery's, read out rather than typed; `typing` once
     * they have none, or chose another ("Use a different address"), which
     * is never filled in again; null until the bag has asked.
     */
    saved: "shown" | "typing" | null;
    /**
     * "Note for ‹business›": a gift message, "no sesame", "ring the bell".
     * Optional, and sent with the order for the business to read. Kept
     * while the page is open and never written to the visit's storage
     * (`bag-draft-store.ts`): it may say something about someone's health.
     */
    note: string;
    /**
     * The discount code applied in the bag (DEC-104), as typed and tidied;
     * null for none. The quote judges it every time it prices the bag.
     */
    code: string | null;
    /** One key per request: the same bag placed again is the same order. */
    checkout: { print: string; key: string } | null;
}

/** The bag as the button priced it: "₹1,240", and how many things. */
export interface BagPriced {
    total: string;
    count: number;
}

export const EMPTY_DRAFT: BagDraft = {
    way: null,
    pay: null,
    address: EMPTY_ADDRESS,
    saved: null,
    note: "",
    code: null,
    checkout: null,
};

/** The way to pay picked, if still offered; else the first offered. */
export function payChosen(
    pays: readonly { type: ShopPayment; label: string }[],
    picked: ShopPayment | null,
): { type: ShopPayment; label: string } | null {
    return pays.find((p) => p.type === picked) ?? pays.at(0) ?? null;
}
