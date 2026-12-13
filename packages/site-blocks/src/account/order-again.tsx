"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { cn } from "../lib/utils";
import { addToBag } from "../shop/bag-store";
import type { OrderAgainPick } from "./order-again-pick";
import { orderAgainNote } from "./order-again-pick";
import { textLink } from "./parts";

/**
 * Order again (board FTA-Orders C; plan 2026-12-07-001 U13, KTD-14): the
 * lines of a past order still on sale here go back in the bag, and the bag
 * opens (`/cart`, KTD-3). Only listing, option and quantity go in: the
 * bag's checkout re-quotes every price, so nothing is taken from the old
 * order. A line no longer offered stays out, and the page says so, with
 * the way to the bag.
 */

const OFFLINE = "We couldn't read this order. Try again in a moment.";

export function OrderAgain({
    site,
    pick: given,
    load,
    label = "Order these again",
    ariaLabel,
    className,
    cartHref = "/cart",
}: {
    /** The bag's key: the site's id. */
    site: string;
    /** The lines to put back, when the page has read the order. */
    pick?: OrderAgainPick;
    /** Or read them on press (the list); null: couldn't be read. */
    load?: () => Promise<OrderAgainPick | null>;
    label?: string;
    ariaLabel?: string;
    className: string;
    cartHref?: string;
}) {
    const router = useRouter();
    const [busy, setBusy] = useState(false);
    const [note, setNote] = useState<{ text: string; bag: boolean } | null>(
        null,
    );

    async function press() {
        if (busy) return;
        setBusy(true);
        setNote(null);
        const pick = given ?? (load ? await load().catch(() => null) : null);
        setBusy(false);
        if (!pick) {
            setNote({ text: OFFLINE, bag: false });
            return;
        }
        for (const item of pick.items) addToBag(site, item);
        if (pick.missing === 0 && pick.items.length > 0) {
            router.push(cartHref);
            return;
        }
        setNote({ text: orderAgainNote(pick), bag: pick.items.length > 0 });
    }

    return (
        <span className="grid gap-1.5">
            <button
                type="button"
                disabled={busy}
                onClick={() => void press()}
                className={className}
                aria-label={ariaLabel}
            >
                {busy ? "Adding…" : label}
            </button>
            {note ? (
                <span role="status" className="text-site-body text-[13.5px]">
                    {note.text}{" "}
                    {note.bag ? (
                        <Link
                            href={cartHref}
                            className={cn(
                                textLink,
                                "inline-flex min-h-11 items-center font-semibold",
                            )}
                        >
                            View bag
                        </Link>
                    ) : null}
                </span>
            ) : null}
        </span>
    );
}
