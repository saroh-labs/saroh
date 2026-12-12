"use client";

import type { LookId } from "@saroh/block-contract";
import { useCallback, useEffect, useState } from "react";

import type { SignedInCustomer } from "../account/api";
import { focusRing } from "../booking-flow/styles";
import { cn } from "../lib/utils";
import { readQrSource, withQrSource } from "../qr-source";
import { useSiteBusiness } from "../site-business";
import { itemsText } from "../test-release/words";
import type { ShopCheckoutApi } from "./api";
import { readBagDraft, writeBagDraft } from "./bag-draft-store";
import { bagCount, bagShown, clearBag, onOpenBag, useBag } from "./bag-store";
import type { BagDraft, BagPriced } from "./checkout-helpers";
import {
    EMPTY_DRAFT,
    STANDING_POLL_MS,
    STANDING_POLL_TRIES,
} from "./checkout-helpers";
import { LookBagSheet } from "./look-bag";
import { readPendingCheckout, writePendingCheckout } from "./pending-checkout";

/**
 * The bag in the site's header (round-2 G13). Every look, Classic included,
 * opens the drawer (`look-bag.tsx`), whose Check out leads to `/checkout`
 * (DEC-289), where the way, the address and paying are asked.
 *
 * The header draws it only on a site that takes online orders (the site's
 * server asks the API first); it shows once something is in the bag, as
 * the design's round bag button with its count.
 *
 * The bag's draft (`bag-draft-store.ts`) is shared with `/checkout`: the
 * drawer opens on what the checkout page kept. A payment made but not yet
 * confirmed when its page closed is remembered (`pending-checkout.ts`) and
 * asked about here until the server answers; the bag empties once the
 * order is placed.
 */

export interface ShopBagProps {
    /** The site the bag belongs to (its id). */
    site: string;
    api: ShopCheckoutApi;
    /** Signed in, a remembered payment is asked about (`pending-checkout.ts`). */
    customer: SignedInCustomer | null;
    /**
     * Folio, Quiet or Live (DEC-172, U11); absent, the drawer draws in
     * Classic's styles (U16).
     */
    look?: LookId;
    /** Where Check out leads. */
    checkoutHref?: string;
}

export function ShopBag({
    site,
    api,
    customer,
    look,
    checkoutHref = "/checkout",
}: ShopBagProps) {
    const items = useBag(site);
    const count = bagCount(items);
    const { address: addressBy } = useSiteBusiness();
    const [open, setOpen] = useState(false);
    // The way, the address and the code kept for the visit, shared with
    // `/checkout`. Never drawn until the bag opens, so the server's empty
    // draft and the browser's kept one can differ.
    const [draft, setDraft] = useState<BagDraft>(() =>
        typeof window === "undefined"
            ? EMPTY_DRAFT
            : readBagDraft(site, addressBy),
    );
    useEffect(() => writeBagDraft(site, draft), [site, draft]);
    // The QR code whose scan opened this page load (`qr-source.ts`), held
    // in memory and carried to Check out. Never drawn, so the server's null
    // and the browser's tag can differ.
    const [source] = useState(readQrSource);
    // One left from an earlier page is asked about again. It is never
    // drawn, so the server's null and the browser's id can differ.
    const [pending, setPending] = useState<string | null>(() =>
        typeof window === "undefined" ? null : readPendingCheckout(site),
    );

    // What closing the bag does on `/cart` (KTD-3): leave it for the page
    // the visitor came from. Null wherever else the bag opens.
    const [leave, setLeave] = useState<(() => void) | null>(null);
    const show = useCallback(
        (then: (() => void) | null) => {
            // The checkout page keeps the way and the address in the
            // visit's draft: the bag opens on what it holds now.
            setDraft(readBagDraft(site, addressBy));
            setLeave(() => then);
            setOpen(true);
        },
        [site, addressBy],
    );
    useEffect(() => onOpenBag((then) => show(then ?? null)), [show]);
    // Whoever said "added to your bag" takes it down once the bag is open.
    useEffect(() => {
        if (open) bagShown();
    }, [open]);

    const close = useCallback(() => {
        setOpen(false);
        setLeave(null);
    }, []);
    // The bag closed by the visitor, not by Check out: on `/cart`, leave it.
    const dismiss = useCallback(() => {
        close();
        leave?.();
    }, [close, leave]);

    // Keep asking how the remembered payment stands: placed empties the
    // bag; any other answer ends the wait. Signed out, it waits for the
    // next signed-in page.
    useEffect(() => {
        if (!pending || !customer) return;
        let live = true;
        let tries = 0;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const settle = () => {
            writePendingCheckout(site, null);
            setPending(null);
        };
        const ask = () => {
            void api
                .standing(pending)
                .catch(() => null)
                .then((result) => {
                    if (!live) return;
                    if (result?.ok && result.data.state !== "paying") {
                        if (result.data.state === "placed") {
                            clearBag(site);
                            setDraft(EMPTY_DRAFT);
                        }
                        settle();
                        return;
                    }
                    if (
                        result &&
                        !result.ok &&
                        result.reason === "signed-out"
                    ) {
                        return;
                    }
                    tries += 1;
                    if (tries < STANDING_POLL_TRIES) {
                        timer = setTimeout(ask, STANDING_POLL_MS);
                    }
                });
        };
        ask();
        return () => {
            live = false;
            clearTimeout(timer);
        };
    }, [pending, customer, api, site]);

    return (
        <>
            {count > 0 ? (
                <button
                    type="button"
                    onClick={() => show(null)}
                    aria-label={`Your bag, ${count} ${count === 1 ? "item" : "items"}`}
                    className={cn(
                        "border-site-border bg-site-surface text-site-fg relative flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-transform duration-100 hover:opacity-90 active:scale-95",
                        focusRing,
                    )}
                >
                    <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                    >
                        <path
                            d="M6 7 H18 L17 20 H7 Z M9 7 A3 3 0 0 1 15 7"
                            stroke="currentColor"
                            strokeWidth="1.9"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>
                    <span
                        aria-hidden="true"
                        className="bg-site-accent text-site-accent-fg absolute -right-[3px] -top-[3px] flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[12px] font-bold"
                    >
                        {count}
                    </span>
                </button>
            ) : null}

            {open ? (
                <LookBagSheet
                    look={look}
                    site={site}
                    items={items}
                    api={api}
                    draft={draft}
                    onDraft={setDraft}
                    checkoutHref={withQrSource(checkoutHref, source)}
                    onClose={dismiss}
                    onCheckout={close}
                />
            ) : null}
        </>
    );
}

/** "the customer signs in here and pays ₹1,240 for 3 items". */
export function testStopLine({ total, count }: BagPriced): string {
    const pays = total ? `pays ${total}` : "pays";
    return `the customer signs in here and ${pays} for ${itemsText(count)}`;
}
