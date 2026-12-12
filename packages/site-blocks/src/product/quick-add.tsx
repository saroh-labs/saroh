"use client";

import { useId, useState } from "react";

import { cn } from "../lib/utils";
import { addToBag } from "../shop/bag-store";
import { chooseLabel } from "./option-summary";
import type { ShopListingCard } from "./shop-listing";

/**
 * Quick-add on a card (plan U6, R5): a product with 2 to 6 options offered
 * (the API's `quickAdd`) is added without opening its page. "Choose size"
 * opens the options as 44px buttons under it; pressing one adds that
 * option, closes them, and the card says "Added 250 g" to everyone,
 * screen readers too. An option that can't be sold says so and can't be
 * pressed, unless the product takes pre-orders. A full bag keeps what it
 * had and says so, never "Added".
 *
 * Only for a card that can add (`bagSite`); otherwise the card opens the
 * product page as before.
 */
export function QuickAdd({
    product: p,
    bagSite,
    toggleClass,
    optionClass,
}: {
    product: ShopListingCard & { listingId: string };
    bagSite: string;
    /** The card's own control: an outline, as wide as the card. */
    toggleClass: string;
    /** One option's button. */
    optionClass: string;
}) {
    const [open, setOpen] = useState(false);
    const [said, setSaid] = useState<string | null>(null);
    const id = useId();
    const options = p.quickAdd ?? [];
    const label =
        chooseLabel(
            options.map((o) => o.name),
            p.optionName,
        ) ?? "Choose options";

    function add(option: { id: string; name: string }) {
        const after = addToBag(bagSite, {
            listingId: p.listingId,
            variantId: option.id,
            quantity: 1,
        });
        const held = after.some(
            (i) => i.listingId === p.listingId && i.variantId === option.id,
        );
        setSaid(
            held
                ? `Added ${option.name}`
                : "Your bag is full. Take something out to add this.",
        );
        setOpen(false);
    }

    return (
        <span data-quick-add="" className="flex w-full flex-col gap-2">
            <button
                type="button"
                aria-expanded={open}
                aria-controls={id}
                aria-label={`${label} for ${p.name}`}
                onClick={() => {
                    setOpen((o) => !o);
                    setSaid(null);
                }}
                className={cn(toggleClass, "w-full")}
            >
                {label}
            </button>
            {open ? (
                <span
                    id={id}
                    role="group"
                    aria-label={`${p.optionName?.trim() ? p.optionName.trim() : "Options"} for ${p.name}`}
                    className="flex flex-wrap gap-2"
                >
                    {options.map((o) => {
                        const can = o.inStock || Boolean(p.preOrder);
                        return (
                            <button
                                key={o.id}
                                type="button"
                                disabled={!can}
                                aria-label={
                                    can
                                        ? `Add ${o.name} ${p.name} to your bag`
                                        : `${o.name}, sold out`
                                }
                                onClick={() => add(o)}
                                className={cn(
                                    optionClass,
                                    "min-h-11 min-w-11 flex-1 basis-[calc(50%-4px)]",
                                    !can &&
                                        "text-site-muted cursor-not-allowed border-dashed line-through",
                                )}
                            >
                                {o.name}
                            </button>
                        );
                    })}
                </span>
            ) : null}
            <span
                role="status"
                className="text-site-fg text-[14px] font-semibold"
            >
                {said}
            </span>
        </span>
    );
}
