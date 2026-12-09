"use client";

import type { LookId } from "@saroh/block-contract";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { browsePriceWords } from "../lib/gst-price";
import { formatAmount } from "../lib/money";
import { cn } from "../lib/utils";
import { LOOK_EASE, LOOK_RING } from "../look-header-parts";
import { useProductSelection } from "../product/product-page";
import { useQrSource, withQrSource } from "../qr-source";
import { footTaken } from "../sticky-actions";
import { allInBagWords } from "./add-to-bag";
import { addToBag, MAX_ITEM_QUANTITY, openBag, useBag } from "./bag-store";
import { shopStyles } from "./look-shop";

/**
 * A product page's action (DEC-172 U11; plan 2026-12-07 U7, board
 * FTS-Product A). Folio, Quiet and Live draw it; with no look it draws in
 * Classic's shapes (U16): Classic's page draws it too since the Classic
 * switch (DEC-289).
 *
 * - A quantity, then "Add to bag · ₹560", the page's one filled button
 *   (`data-site-primary`), naming what that many cost. Once added it reads
 *   "Added · View bag" and opens the bag; a new quantity or option brings
 *   Add back.
 * - Buy now beside it (KTD-7): that option and quantity go in the bag,
 *   whatever is there stays, and the visitor lands on the checkout, a QR
 *   visit's source carried on (KTD-15).
 * - A sold-out option of a product that takes pre-orders: the same button
 *   says "Pre-order"; the page's stock line says when it ships.
 * - Sold out: "Ask about it" where the site has a way to ask, and the way
 *   back to the shop. "Tell me when it's back" is its own block above
 *   (`BackInStock`).
 * - ONE FIXED BAR ON A PHONE: the bar repeats the action only while the
 *   page's own button is off screen and nothing else holds the foot
 *   (`footTaken`: an open sheet or the consent notice). It marks itself
 *   `data-site-chrome-bar="product"`, which `StickyActions` reads as the
 *   foot taken, so Live's dock gives way to it and never stands beside it.
 */
export function LookAddToBag({
    look,
    site,
    listingId,
    askHref = null,
    shopHref = "/shop",
    checkoutHref = "/checkout",
}: {
    look?: LookId;
    site: string;
    listingId: string;
    /** Where "Ask about it" leads; null: none. */
    askHref?: string | null;
    shopHref?: string;
    /** Where Buy now lands. */
    checkoutHref?: string;
}) {
    const selection = useProductSelection();
    const shape = shopStyles(look);
    const bag = useBag(site);
    const router = useRouter();
    const source = useQrSource();
    const main = useRef<HTMLDivElement>(null);
    const [mainShown, setMainShown] = useState(true);
    const [taken, setTaken] = useState(false);
    const [quantity, setQuantity] = useState(1);
    const [added, setAdded] = useState(false);
    const [full, setFull] = useState(false);
    const variantId = selection?.variantId ?? null;

    // The bar shows only while the page's own action is off screen.
    useEffect(() => {
        const el = main.current;
        if (!el || typeof IntersectionObserver === "undefined") return;
        const seen = new IntersectionObserver(([entry]) =>
            setMainShown(entry.isIntersecting),
        );
        seen.observe(el);
        return () => seen.disconnect();
    }, [selection?.soldOut]);
    // …and never over a sheet or the consent notice.
    useEffect(() => {
        const check = () => setTaken(footTaken(document));
        check();
        const watch = new MutationObserver(check);
        watch.observe(document.body, { childList: true, subtree: true });
        return () => watch.disconnect();
    }, []);
    // Another option starts again from one, not yet added (set while
    // drawing, React's way to reset state when a prop changes).
    const [shownFor, setShownFor] = useState(variantId);
    if (shownFor !== variantId) {
        setShownFor(variantId);
        setQuantity(1);
        setAdded(false);
        setFull(false);
    }

    if (!selection) return null;

    if (selection.soldOut) {
        return (
            <div
                data-look-add="sold-out"
                className="flex flex-wrap items-center gap-x-5 gap-y-1"
            >
                {/* "Sold out" is the page's own stock line, above. */}
                {askHref ? (
                    <a
                        href={askHref}
                        aria-label={`Ask about ${selection.name}`}
                        className={shape.link}
                    >
                        Ask about it
                    </a>
                ) : null}
                <a href={shopHref} className={shape.link}>
                    Back to the shop
                </a>
            </div>
        );
    }

    const held =
        bag.find((i) => i.listingId === listingId && i.variantId === variantId)
            ?.quantity ?? 0;
    // How many more can go in: not past "Only 2 left" (UX-058), nor 99.
    const most =
        typeof selection.left === "number"
            ? Math.max(0, selection.left - held)
            : Math.max(0, MAX_ITEM_QUANTITY - held);
    const room = most > 0;
    const count = Math.min(quantity, Math.max(1, most));
    const what = selection.variantTitle
        ? `${selection.name}, ${selection.variantTitle.toLowerCase()}`
        : selection.name;
    const price = priceFor(selection, count);
    const verb = selection.preOrder ? "Pre-order" : "Add to bag";

    /** Puts `count` in the bag; false when the bag had no room for it. */
    function put(): boolean {
        if (!room) return false;
        const after = addToBag(site, {
            listingId,
            variantId,
            quantity: count,
        });
        const inBag = after.some(
            (i) => i.listingId === listingId && i.variantId === variantId,
        );
        setFull(!inBag);
        return inBag;
    }

    function press() {
        if (added) {
            openBag();
            return;
        }
        if (put()) setAdded(true);
    }

    function buyNow() {
        // Already in the bag with no room for more: on to pay for it.
        if (put() || held > 0) router.push(withQrSource(checkoutHref, source));
    }

    function pick(next: number) {
        setQuantity(Math.min(Math.max(1, next), Math.max(1, most)));
        setAdded(false);
        setFull(false);
    }

    const label = added
        ? "Added · View bag"
        : !room && typeof selection.left === "number"
          ? allInBagWords(selection.left)
          : price
            ? // A look says it with a comma (Product A); Classic is pinned.
              `${verb}${look ? "," : " ·"} ${price}`
            : verb;
    const off = !added && !room;

    return (
        <div data-look-add={added ? "added" : "add"}>
            <div ref={main} className="grid gap-3">
                <div className="flex items-center gap-3">
                    <QuantityPicker
                        quantity={count}
                        most={Math.max(1, most)}
                        disabled={off}
                        onChange={pick}
                    />
                    <button
                        type="button"
                        onClick={press}
                        disabled={off}
                        // The page's one filled button; the bar's is chrome.
                        data-site-primary=""
                        className={cn(
                            shape.primary(off),
                            "min-w-0 flex-1 px-4 sm:px-6",
                        )}
                    >
                        {label}
                    </button>
                </div>
                {room || held > 0 ? (
                    <button
                        type="button"
                        onClick={buyNow}
                        className={cn(shape.outline, "w-full")}
                    >
                        Buy now
                    </button>
                ) : null}
            </div>
            <p role="status" className="sr-only">
                {added ? `${what}: in your bag` : ""}
            </p>
            {full ? (
                <p
                    role="status"
                    className="text-site-fg mt-3 text-[14px] font-semibold"
                >
                    Your bag is full. Take something out to add this.
                </p>
            ) : null}

            {/* The phone's bar: the same action, only while the page's own
                is off screen and nothing else holds the foot. */}
            {!mainShown && !taken && (room || added) ? (
                <div
                    data-site-chrome-bar="product"
                    data-look-bar=""
                    data-site-fade=""
                    className={cn(
                        "bg-site-bg fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 px-[var(--site-page-margin,16px)] pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 min-[700px]:hidden",
                        look === "folio"
                            ? "border-site-fg border-t"
                            : "border-site-border border-t",
                    )}
                >
                    <p className="min-w-0 flex-1 px-4 sm:px-6">
                        <span className="text-site-fg block truncate text-[15px] font-semibold">
                            {selection.name}
                        </span>
                        <span className="text-site-body block truncate text-[13.5px] tabular-nums">
                            {[selection.variantTitle, priceFor(selection, 1)]
                                .filter(Boolean)
                                .join(", ")}
                        </span>
                    </p>
                    <button
                        type="button"
                        onClick={press}
                        aria-label={
                            added ? "Added · View bag" : `${verb}: ${what}`
                        }
                        className={cn(shape.primary(), "shrink-0")}
                    >
                        {added ? "View bag" : verb}
                    </button>
                </div>
            ) : null}
        </div>
    );
}

/** What `count` of the choice cost, as the button names it. */
function priceFor(
    selection: {
        price: string;
        payAmount?: string;
        gstAdded?: boolean;
        currency?: string;
    },
    count: number,
): string {
    if (!selection.currency) return "";
    const unit = selection.payAmount ?? selection.price;
    const total = ((Math.round(Number(unit) * 100) * count) / 100).toFixed(2);
    const words = formatAmount(total, selection.currency);
    return selection.payAmount
        ? words
        : browsePriceWords(words, selection.gstAdded === true);
}

/** The quantity before adding: an outline, 44px a button. */
function QuantityPicker({
    quantity,
    most,
    disabled,
    onChange,
}: {
    quantity: number;
    most: number;
    disabled: boolean;
    onChange: (next: number) => void;
}) {
    const button = cn(
        "text-site-fg flex size-11 shrink-0 cursor-pointer items-center justify-center text-lg leading-none hover:bg-[color-mix(in_srgb,hsl(var(--site-fg))_7%,transparent)] disabled:cursor-not-allowed disabled:opacity-40",
        LOOK_RING,
        LOOK_EASE,
    );
    return (
        <span
            role="group"
            aria-label="Quantity"
            data-quantity-picker=""
            className="rounded-site border-site-rule inline-flex h-11 shrink-0 items-center overflow-hidden border"
        >
            <button
                type="button"
                onClick={() => onChange(quantity - 1)}
                disabled={disabled || quantity <= 1}
                aria-label="One fewer"
                className={button}
            >
                <span aria-hidden="true">−</span>
            </button>
            <span
                aria-live="polite"
                className="min-w-7 text-center text-[15px] font-semibold tabular-nums"
            >
                {quantity}
            </span>
            <button
                type="button"
                onClick={() => onChange(quantity + 1)}
                disabled={disabled || quantity >= most}
                aria-label="One more"
                className={button}
            >
                <span aria-hidden="true">+</span>
            </button>
        </span>
    );
}
