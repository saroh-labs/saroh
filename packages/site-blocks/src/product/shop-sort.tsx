import { cn } from "../lib/utils";

/**
 * The shop's sort (plan U6, KTD-8): the visitor's choice, kept in the
 * address as `?sort=`. No value is the shop's own order ("Our picks"). The
 * API checks the same list; the page drops anything else from the address
 * before the page cache keys on it, so only these are ever kept.
 *
 * No `"use client"`: the server page normalises with it. The skeleton is
 * parked, not a route's loading state: `/shop` is public and can 404, so it
 * renders before its first byte (DEV_LEARNINGS, UX-071 and 8 Dec).
 */
export const SHOP_SORTS = [
    { value: null, label: "Our picks" },
    { value: "newest", label: "Newest" },
    { value: "price-asc", label: "Price, low to high" },
    { value: "price-desc", label: "Price, high to low" },
] as const;

export type ShopSort = Exclude<(typeof SHOP_SORTS)[number]["value"], null>;

/** A sort from the address, or null for anything that isn't one. */
export function shopSortOf(value: unknown): ShopSort | null {
    return (
        SHOP_SORTS.find((s) => s.value !== null && s.value === value)?.value ??
        null
    );
}

/** The shop grid's columns: 2 on a phone, 3 from 700px, 4 from 1000px. */
export const SHOP_GRID =
    "m-0 mt-8 grid list-none grid-cols-2 gap-x-3.5 gap-y-8 p-0 min-[700px]:grid-cols-3 min-[700px]:gap-x-6 min-[1000px]:grid-cols-4 min-[1000px]:gap-x-7 min-[1000px]:gap-y-10";

const bone = "bg-site-border block";

/**
 * `/shop` while it loads (audit #7): the title, the bar and eight cards in
 * the grid's own columns, so nothing jumps when the shop arrives. Drawn
 * before the look is known, in the site's tokens only.
 */
export function ShopListingSkeleton() {
    return (
        <main className="w-full">
            <section
                data-shop-skeleton=""
                aria-busy="true"
                aria-label="Loading the shop"
                className="max-w-site-content mx-auto w-full px-[var(--site-page-margin,20px)] pb-[var(--site-section-padding,64px)] pt-10 min-[700px]:pt-[calc(var(--site-section-padding,64px)*0.6)]"
            >
                <span
                    className={cn(
                        bone,
                        "rounded-site-s h-12 w-48 min-[700px]:h-16",
                    )}
                />
                <span
                    className={cn(
                        bone,
                        "rounded-site-s mt-4 h-4 w-full max-w-[32rem]",
                    )}
                />
                <span className="border-site-border mt-7 flex h-[77px] items-center gap-3 border-y">
                    <span className={cn(bone, "rounded-site h-11 w-20")} />
                    <span
                        className={cn(
                            bone,
                            "rounded-site hidden h-11 w-24 min-[700px]:block",
                        )}
                    />
                    <span
                        className={cn(bone, "rounded-site ml-auto h-11 w-32")}
                    />
                </span>
                <ul className={SHOP_GRID}>
                    {Array.from({ length: 8 }, (_, i) => (
                        <li key={i} className="flex min-w-0 flex-col gap-2.5">
                            <span
                                className={cn(
                                    bone,
                                    "rounded-site-photo aspect-square w-full",
                                )}
                            />
                            <span
                                className={cn(bone, "rounded-site-s h-5 w-3/4")}
                            />
                            <span
                                className={cn(
                                    bone,
                                    "rounded-site-s h-3.5 w-1/2",
                                )}
                            />
                            <span
                                className={cn(
                                    bone,
                                    "rounded-site mt-1 h-11 w-full",
                                )}
                            />
                        </li>
                    ))}
                </ul>
            </section>
        </main>
    );
}
