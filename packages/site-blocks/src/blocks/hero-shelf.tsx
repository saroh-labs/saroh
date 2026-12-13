"use client";

import type { LookId, RenderedHero } from "@saroh/block-contract";
import { HERO_SHELF_MAX } from "@saroh/block-contract";
import { useEffect, useState } from "react";

import { DEFAULT_API_URL } from "../api-url";
import { browsePriceWords } from "../lib/gst-price";
import { formatAmount } from "../lib/money";
import { productCardsOf } from "../lib/product-grid-read";
import { siteImage } from "../lib/site-image";
import { cn } from "../lib/utils";
import { NamePlate } from "../product/name-plate";
import { chooseLabel } from "../product/option-summary";
import type { ShopListingCard } from "../product/shop-listing";
import { SiteLink } from "../site-link";
import { ctaClasses } from "./cta";
import type { HeroLevel } from "./hero-level";
import { frontButton, said } from "./look-front";
import { ProductStepper } from "./product-stepper";

/**
 * The Answer panel's Shelf (U4, board FTT-Hero E): up to three products the
 * owner picked (`panel.productIds`), each with its photo, name, line,
 * price and a way to it, beside the heading. The hero's `shelf` layout is
 * the Answer panel with this kind.
 *
 * Read live in the browser, as the other panels' facts are: the picked
 * products still on sale at the storefront the site sells from, in the
 * public shop read's order. The cached page carries the plain way in, "See
 * the shop"; a failed read keeps it. A shelf with none on sale, or a shop
 * that is off, draws the hero's Centered layout (`shelfFallsBack`), as a
 * panel with nothing true to say does.
 *
 * Where the site takes orders (`bagSite`), a row with nothing to choose
 * adds to the bag in place with the product grid's own control (D22,
 * `ProductStepper`); a product with options, or one sold out, keeps View.
 */

export type ShelfLoad =
    | { kind: "loading" }
    | { kind: "ready"; products: ShopListingCard[] }
    /** The shop isn't open on this site (404). */
    | { kind: "off" }
    | { kind: "error" };

/** The products a shelf's read returns, at most three. */
export function useShelfRead(
    on: boolean,
    content: RenderedHero,
    siteId: string | null | undefined,
    apiUrl: string | undefined,
    given: readonly ShopListingCard[] | undefined,
): ShelfLoad {
    const ids = (content.panel?.productIds ?? []).slice(0, HERO_SHELF_MAX);
    const key = ids.join(",");
    const [state, setState] = useState<ShelfLoad>({ kind: "loading" });
    useEffect(() => {
        if (!on || given || !siteId || key === "") return;
        let active = true;
        void (async (): Promise<ShelfLoad> => {
            try {
                const res = await fetch(
                    `${apiUrl ?? DEFAULT_API_URL}/public/sites/${encodeURIComponent(siteId)}/shop/products?source=picked&ids=${encodeURIComponent(key)}&count=${HERO_SHELF_MAX}`,
                    { headers: { accept: "application/json" } },
                );
                if (res.status === 404) return { kind: "off" };
                if (!res.ok) return { kind: "error" };
                const products = productCardsOf(
                    await res.json().catch(() => null),
                );
                return products
                    ? {
                          kind: "ready",
                          products: products.slice(0, HERO_SHELF_MAX),
                      }
                    : { kind: "error" };
            } catch {
                return { kind: "error" };
            }
        })().then((next) => {
            if (active) setState(next);
        });
        return () => {
            active = false;
        };
    }, [on, given, siteId, apiUrl, key]);
    if (given) {
        return { kind: "ready", products: given.slice(0, HERO_SHELF_MAX) };
    }
    // Nothing picked: an empty shelf, said at once rather than read.
    if (key === "") return { kind: "ready", products: [] };
    return state;
}

/**
 * Whether the shelf has nothing to show: no product picked or on sale, or a
 * shop that is off. On a live site the hero then draws its Centered layout;
 * the editor's canvas (no site) says what will show instead.
 */
export function shelfFallsBack(load: ShelfLoad): boolean {
    return (
        load.kind === "off" ||
        (load.kind === "ready" && load.products.length === 0)
    );
}

/** The card's own shop link, the plain way in. */
const SHOP_HREF = "/shop";

export function ShelfPanel({
    content,
    look,
    level = 1,
    load,
    canvas,
    bagSite = null,
}: {
    content: RenderedHero;
    look?: LookId;
    level?: HeroLevel;
    load: ShelfLoad;
    /** The site whose bag a row's Add fills, set only where it takes orders. */
    bagSite?: string | null;
    /** The editor's canvas, with no site to read: say what shows. */
    canvas: boolean;
}) {
    const words = said(content.panel?.words);
    const Title = level === 1 ? "h2" : "h3";
    const products = load.kind === "ready" ? load.products : [];
    const photos = products.some((p) => p.image !== null);
    return (
        <div
            data-site-answer-panel="shelf"
            className={cn(
                "bg-site-surface text-site-fg border-site-border min-w-0 border px-6 pb-5 pt-5 min-[480px]:px-8 min-[480px]:pb-6",
                look
                    ? "rounded-site-photo min-[480px]:pt-3"
                    : "rounded-[calc(var(--site-radius)*1.4)]",
            )}
        >
            <Title
                data-site-title=""
                className="text-site-muted text-[15px] font-normal leading-snug"
            >
                {words ?? "Picked for you"}
            </Title>
            <div aria-live="polite" data-live-state={load.kind}>
                {products.length === 0 ? (
                    <>
                        <p className="text-site-body mb-4 mt-3 text-[15px] leading-[1.5]">
                            {canvas
                                ? "The products you pick show here on your live site, with their photo and price."
                                : (said(content.panel?.shopLine) ??
                                  "Everything we sell is in the shop.")}
                        </p>
                        <SiteLink
                            href={SHOP_HREF}
                            className={
                                look
                                    ? frontButton(look, "outline", "w-full")
                                    : cn(
                                          ctaClasses("secondary"),
                                          "min-h-11 w-full",
                                      )
                            }
                        >
                            {said(content.panel?.shopLabel) ?? "See the shop"}
                        </SiteLink>
                    </>
                ) : (
                    <>
                        <ul>
                            {products.map((p) => (
                                <ShelfRow
                                    key={p.slug}
                                    product={p}
                                    photos={photos}
                                    look={look}
                                    bagSite={bagSite}
                                    viewLabel={
                                        said(content.panel?.viewLabel) ?? "View"
                                    }
                                />
                            ))}
                        </ul>
                        {/* The owner's line under the rows, when written
                            (FTT-Hero E: shipping, prices with GST). */}
                        {said(content.panel?.shopLine) ? (
                            <p className="text-site-muted mt-3 text-[14px] leading-snug">
                                {said(content.panel?.shopLine)}
                            </p>
                        ) : null}
                    </>
                )}
            </div>
        </div>
    );
}

function ShelfRow({
    product: p,
    photos,
    look,
    bagSite,
    viewLabel,
}: {
    product: ShopListingCard;
    photos: boolean;
    look?: LookId;
    bagSite: string | null;
    viewLabel: string;
}) {
    const adds =
        bagSite !== null &&
        !!p.listingId &&
        !p.soldOut &&
        chooseLabel(p.variantTitles, p.optionName) === null;
    const href = `${SHOP_HREF}/${encodeURIComponent(p.slug)}`;
    const line = said(p.blurb);
    const price = browsePriceWords(
        formatAmount(p.price, p.currency),
        p.gstAdded === true,
    );
    return (
        <li
            className={cn(
                "border-site-border grid items-center gap-x-4 gap-y-2 border-b py-4 last:border-b-0 min-[480px]:gap-x-5",
                photos
                    ? "grid-cols-[64px_minmax(0,1fr)] min-[480px]:grid-cols-[88px_minmax(0,1fr)_auto]"
                    : "grid-cols-[minmax(0,1fr)] min-[480px]:grid-cols-[minmax(0,1fr)_auto]",
            )}
        >
            {photos ? (
                p.image ? (
                    <img
                        src={p.image.url}
                        alt={p.image.alt}
                        {...siteImage("below", {
                            src: p.image.url,
                            sizes: "88px",
                        })}
                        className={cn(
                            "bg-site-bg aspect-square w-full object-cover",
                            look
                                ? "rounded-site-photo"
                                : "rounded-[var(--site-radius)]",
                        )}
                    />
                ) : (
                    <NamePlate
                        name={p.name}
                        className="aspect-square w-full rounded-[var(--site-radius)] !p-2 [&>span:last-child]:text-[13px]"
                    />
                )
            ) : null}
            <div className="min-w-0">
                <h3 className="text-[17px] font-semibold leading-snug [overflow-wrap:anywhere] min-[480px]:text-[18px]">
                    <SiteLink
                        href={href}
                        className="focus-visible:ring-site-accent rounded-[2px] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2"
                    >
                        {p.name}
                    </SiteLink>
                </h3>
                {line ? (
                    <p className="text-site-muted mt-0.5 line-clamp-2 text-[14px] leading-snug min-[480px]:text-[15px]">
                        {line}
                    </p>
                ) : null}
            </div>
            <div
                className={cn(
                    "flex items-center justify-between gap-4 min-[480px]:justify-end",
                    photos && "col-span-2 min-[480px]:col-span-1",
                )}
            >
                <span
                    className={cn(
                        "text-[15px] font-semibold tabular-nums",
                        p.soldOut && "text-site-muted",
                    )}
                >
                    {p.soldOut ? "Sold out" : price}
                </span>
                {adds ? (
                    <span className="w-[7.5rem] shrink-0">
                        <ProductStepper product={p} bagSite={bagSite} />
                    </span>
                ) : (
                    <SiteLink
                        href={href}
                        className={
                            look
                                ? frontButton(look, "outline", "min-h-11 px-4")
                                : cn(ctaClasses("secondary"), "min-h-11 px-4")
                        }
                    >
                        {viewLabel}
                        <span className="sr-only"> {p.name}</span>
                    </SiteLink>
                )}
            </div>
        </li>
    );
}
