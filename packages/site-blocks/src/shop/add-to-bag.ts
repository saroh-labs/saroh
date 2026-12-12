import { focusRing } from "../booking-flow/styles";
import { cn } from "../lib/utils";

/**
 * What the product page's action and the shop's quick add share (DEC-289):
 * how many more fit in the bag, the words once it's all there, and the
 * action button (Ask about ordering, Tell me when it's back). The buttons
 * themselves are `look-add-to-bag.tsx` and `shop-listing-look.tsx`, for
 * every look and Classic.
 */

/**
 * Whether one more can go in the bag (UX-058): not past what the page says
 * is left ("Only 1 left"). Null `left` is a shelf the page doesn't count
 * out loud — the bag's quote still refuses what can't be sold.
 */
export function roomInBag(left: number | null | undefined, inBag: number) {
    return left === null || left === undefined || inBag < left;
}

/** The button's words once everything left is in the bag. */
export function allInBagWords(left: number): string {
    return left === 1
        ? "The last one is in your bag"
        : `All ${left} are in your bag`;
}

/*
 * The product page's one action: the accent, 48px, the page's widest
 * button. Where it stands alone at a desk it keeps a width of its own
 * (15rem at least), so "Add to bag · ₹180" and "Sold out" are one size and
 * nothing beside it moves.
 */
export const actionButton = cn(
    "bg-site-accent text-site-accent-fg inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-[calc(var(--site-radius,2px)+8px)] px-6 text-[15px] font-semibold tabular-nums transition-[opacity,transform] duration-100 ease-out hover:opacity-90 active:scale-[0.98] sm:w-auto sm:min-w-[15rem]",
    focusRing,
);
