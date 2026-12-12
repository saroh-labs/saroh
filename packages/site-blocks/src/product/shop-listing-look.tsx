"use client";

import type { LookId } from "@saroh/block-contract";
import { useState, useSyncExternalStore } from "react";

import { browsePriceWords } from "../lib/gst-price";
import { moneyLocaleOf } from "../lib/money";
import { siteImage } from "../lib/site-image";
import { cn } from "../lib/utils";
import { showsCount } from "../live/live-state";
import { useLiveRead } from "../live/use-live-read";
import { LOOK_EASE, LOOK_RING } from "../look-header-parts";
import type { BusinessReach } from "../reach-links";
import { roomInBag } from "../shop/add-to-bag";
import { askAboutHref } from "../shop/ask-about-ordering";
import { BagStepper } from "../shop/bag-stepper";
import { addToBag, setQuantity, useBag } from "../shop/bag-store";
import { shopStyles } from "../shop/look-shop";
import { struckWordOf, taxWordOf, useSiteBusiness } from "../site-business";
import { NamePlate } from "./name-plate";
import { chooseLabel } from "./option-summary";
import { formatAmount } from "./product-page";
import { QuickAdd } from "./quick-add";
import { categoriesOf } from "./shop-category";
import type { ShopListingCard } from "./shop-listing";
import { cardSaving } from "./shop-listing";
import type { ShopSort } from "./shop-sort";
import { SHOP_GRID, SHOP_SORTS } from "./shop-sort";

/**
 * The shop page (plan U6, board FTS-Shop A, "chips and sort over the
 * grid"), drawn in each look's type and shapes (DEC-172): the title and the
 * lead line from the delivery settings; one bar with the category chips
 * (only with two or more categories), the count and the visitor's sort
 * (`?sort=`, KTD-8); then an even grid, four across at a desk and two on a
 * phone. Each card: a square photo, the name with its price ("From ₹X"
 * when options differ), the MRP struck when on sale, one line, stock in
 * words ("Only 2 left", "Sold out"), the pre-order day, and one control at
 * the card's foot: Add to bag, quick-add for 2 to 6 options (R5), Choose
 * for more, or "Ask about ordering" where orders are taken by asking.
 * With no look (Classic, plan U16) it draws in Classic's shapes, and is
 * Classic's own `/shop` since the Classic switch (DEC-289).
 *
 * WHAT THE PAGE PROMISES. One line, said once: the owner's own cut-off line
 * when they wrote one ("Order by 9 pm"), then how an order reaches the
 * customer and what it costs, from the location's checkout now
 * (`shopFactsLine`). Nothing is worked out from the clock here: this page
 * is kept by the page cache, so a "today" or a "ready from" would go stale.
 * When it is ready is said in checkout, from the business hours. The only
 * date on a card is a pre-order's own "ships from" day (KTD-6).
 *
 * THE STEPPER (owner, 20 Oct): Add to bag is an outline; once a product's
 * option is in the bag the button is the − 1 + stepper showing how many
 * are in the bag, and − to 0 turns it back. The view's one filled button is
 * the bag's Check out, never a card's.
 *
 * SOLD OUT says "Sold out", with "Ask about it" where the site has a way to
 * ask, and no dead button.
 *
 * "N LEFT" (Live) comes from the shop's public read in the browser
 * (`useLiveRead`), shown only while fresh and only at 5 or fewer: the cached
 * HTML never carries a count, and when the read fails the counts hide and
 * Add still works.
 */

/** Counts show at this many or fewer: anything more isn't news. */
const LEFT_SHOWN_AT_MOST = 5;

/** "6 left" never: only 5 or fewer, and 1 is "Last one". */
export function leftWords(left: number | null | undefined): string | null {
    if (left === null || left === undefined || !Number.isFinite(left)) {
        return null;
    }
    if (left <= 0 || left > LEFT_SHOWN_AT_MOST) return null;
    return left === 1 ? "Last one" : `${left} left`;
}

/** The owner's line without its closing full stops and spaces, in one pass. */
function withoutEndStops(line: string): string {
    let end = line.length;
    while (end > 0 && (line[end - 1] === "." || /\s/.test(line[end - 1] ?? "")))
        end -= 1;
    return line.slice(0, end);
}

/** What the one line about when reads: the owner's line, then the facts. */
export function shopWhenLine(
    cutOff: string | null | undefined,
    facts: string | null | undefined,
): string | null {
    const own = withoutEndStops(cutOff?.trim() ?? "");
    const parts = [own || null, facts?.trim() ? facts.trim() : null].filter(
        (p): p is string => Boolean(p),
    );
    if (parts.length === 0) return null;
    return `${parts.join(". ")}.`;
}

/**
 * The slug → left map from the shop's live counts
 * (`GET /public/sites/:siteId/shop/stock`, review #21); undefined if bad.
 */
export function parseLeft(
    body: unknown,
): Record<string, number | null> | undefined {
    const items =
        body && typeof body === "object"
            ? (body as { items?: unknown }).items
            : undefined;
    if (!Array.isArray(items)) return undefined;
    const map: Record<string, number | null> = {};
    for (const item of items as unknown[]) {
        if (!item || typeof item !== "object") return undefined;
        const { slug, left } = item as { slug?: unknown; left?: unknown };
        if (typeof slug !== "string") return undefined;
        map[slug] = typeof left === "number" ? left : null;
    }
    return map;
}

function ClockMark() {
    return (
        <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="mt-[3px] shrink-0"
        >
            <circle
                cx="12"
                cy="12"
                r="8.25"
                stroke="currentColor"
                strokeWidth="1.5"
            />
            <path
                d="M12 7.5V12l3 2"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
            />
        </svg>
    );
}

/** "Ships from 24 Dec": a pre-order's day, read as the calendar date it is. */
export function preOrderWords(
    preOrder: { shipsFrom: string | null },
    currency: string,
    locale?: string,
): string {
    const day = preOrder.shipsFrom;
    if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return "Pre-order";
    const date = new Date(`${day}T00:00:00Z`);
    if (Number.isNaN(date.getTime())) return "Pre-order";
    const words = date.toLocaleDateString(locale ?? moneyLocaleOf(currency), {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
    });
    return `Pre-order, ships from ${words}`;
}

/**
 * The address with the visitor's sort in it (KTD-8): everything else the
 * address says (`?all=1`) kept, and no `sort` at all for the shop's own
 * order, so the page cache only ever sees a valid one.
 */
export function sortHref(current: string, value: string): string {
    const url = new URL(current);
    if (value) url.searchParams.set("sort", value);
    else url.searchParams.delete("sort");
    return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * A category from an older shared link, kept in the address's
 * `#category=` before the server read `?category=`. Still honoured in the
 * browser, so those links open on their chip.
 */
export function categoryOfHash(hash: string): string | null {
    const value = new URLSearchParams(hash.replace(/^#/, "")).get("category");
    return value?.trim() ? value.trim() : null;
}

/**
 * The address with the picked category in it (`?category=`), which the
 * server reads on the next load so the first paint shows the chip's
 * products; a sort (`sortHref`) keeps it. An old `#category=` is dropped.
 */
export function categoryHref(current: string, name: string | null): string {
    const url = new URL(current);
    if (name) url.searchParams.set("category", name);
    else url.searchParams.delete("category");
    if (categoryOfHash(url.hash)) url.hash = "";
    return `${url.pathname}${url.search}${url.hash}`;
}

function keepCategory(name: string | null) {
    window.history.replaceState(
        null,
        "",
        categoryHref(window.location.href, name),
    );
}

const NO_HASH_CHANGES = () => () => undefined;

/** The visitor's sort, kept in the address (`?sort=`, KTD-8). */
function SortSelect({ value }: { value: ShopSort | null }) {
    return (
        <label
            className={cn(
                "rounded-site border-site-rule text-site-fg relative inline-flex min-h-11 min-w-0 items-center gap-1 border pl-4 pr-9 text-[15px] font-medium",
                "focus-within:ring-site-accent focus-within:ring-offset-site-bg focus-within:ring-2 focus-within:ring-offset-2",
            )}
        >
            <span aria-hidden="true">Sort:</span>
            <select
                aria-label="Sort"
                value={value ?? ""}
                onChange={(e) =>
                    window.location.assign(
                        sortHref(window.location.href, e.target.value),
                    )
                }
                // 16px: a phone never zooms into it. No border, padding or
                // arrow image of its own: the site's form styles give every
                // select both, and the label's box and arrow already do.
                className="text-site-fg min-h-11 min-w-0 max-w-full cursor-pointer appearance-none truncate rounded-none border-0 bg-transparent bg-none py-0 pl-0 pr-8 text-[16px] font-medium shadow-none outline-none"
            >
                {SHOP_SORTS.map((s) => (
                    <option key={s.value ?? ""} value={s.value ?? ""}>
                        {s.label}
                    </option>
                ))}
            </select>
            <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="pointer-events-none absolute right-3"
            >
                <path
                    d="m6 9 6 6 6-6"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </svg>
        </label>
    );
}

export function LookShopListing({
    look,
    title = "Shop",
    lead = null,
    facts = null,
    cutOff = null,
    products,
    basePath = "/shop",
    locale,
    bagSite = null,
    business = null,
    reach = null,
    askHref = null,
    askAbout = false,
    apiUrl = null,
    sort = null,
    category: drawn = null,
}: {
    look?: LookId;
    title?: string;
    /** The shop's line under its title (`shopLeadLine`); null draws none. */
    lead?: string | null;
    /** What it costs to receive (`shopFactsLine`); null when not ordering. */
    facts?: string | null;
    /** The owner's own cut-off line, as written; null or empty draws none. */
    cutOff?: string | null;
    products: ShopListingCard[];
    basePath?: string;
    locale?: string;
    /** The site whose bag the cards add to; null: no bag, no buttons. */
    bagSite?: string | null;
    business?: string | null;
    reach?: BusinessReach | null;
    /** The site's enquiry page: "Ask about it", Message; null: none. */
    askHref?: string | null;
    /**
     * The site takes no online order now but can be asked (G13): each card
     * says "Ask about ordering", to `askHref`, in place of Add to bag.
     */
    askAbout?: boolean;
    /** The public API, for Live's "N left" in the browser; null: none. */
    apiUrl?: string | null;
    /** The visitor's sort, from the address; null: the shop's own order. */
    sort?: ShopSort | null;
    /** The visitor's category, from `?category=`; null: everything. */
    category?: string | null;
}) {
    const shape = shopStyles(look);
    const site = useSiteBusiness();
    const categories = categoriesOf(products);
    // Undefined until a chip is tapped: the address's category leads, an
    // old link's `#category=` before the server's `?category=`.
    const [tapped, setTapped] = useState<string | null | undefined>();
    const fromHash = useSyncExternalStore(
        NO_HASH_CHANGES,
        () => categoryOfHash(window.location.hash),
        () => null,
    );
    const category = tapped === undefined ? (fromHash ?? drawn) : tapped;
    const picked = categories.includes(category ?? "") ? category : null;
    const shown = picked
        ? products.filter((p) => p.categoryName?.trim() === picked)
        : products;
    const bag = useBag(bagSite ?? "");
    const [full, setFull] = useState(false);

    const liveUrl =
        look === "live" && bagSite && apiUrl
            ? `${apiUrl}/public/sites/${encodeURIComponent(bagSite)}/shop/stock`
            : null;
    const live = useLiveRead(liveUrl, parseLeft);

    const anyPhoto = shown.some((p) => p.image !== null);
    const when = shopWhenLine(cutOff, facts);
    // The card's control: as wide as the card, its words free to wrap in
    // a phone's two columns rather than run out of the card.
    const control = cn(
        shape.outline,
        "h-auto min-h-11 w-full whitespace-normal px-3 py-1.5 text-center",
    );

    function heldOf(p: ShopListingCard): number {
        const variantId = p.bagVariantId ?? null;
        return (
            bag.find(
                (i) => i.listingId === p.listingId && i.variantId === variantId,
            )?.quantity ?? 0
        );
    }

    function change(p: ShopListingCard, next: number) {
        if (!bagSite || !p.listingId) return;
        const variantId = p.bagVariantId ?? null;
        const held = heldOf(p);
        if (next > held) {
            if (p.soldOut || !roomInBag(p.bagLeft, held)) return;
            const after = addToBag(bagSite, {
                listingId: p.listingId,
                variantId,
                quantity: 1,
            });
            // A full bag keeps what it had: say so, never "added".
            setFull(
                !after.some(
                    (i) =>
                        i.listingId === p.listingId &&
                        i.variantId === variantId,
                ),
            );
            return;
        }
        setFull(false);
        setQuantity(bagSite, { listingId: p.listingId, variantId }, next);
    }

    const centred = look === "quiet";
    const count = shown.length;

    return (
        <section
            data-shop-look={look}
            className="max-w-site-content mx-auto w-full px-[var(--site-page-margin,20px)] pb-[var(--site-section-padding,64px)] pt-10 min-[700px]:pt-[calc(var(--site-section-padding,64px)*0.6)]"
        >
            <header className={cn(centred && "min-[700px]:text-center")}>
                <h1 className={shape.title}>{title}</h1>
                {lead ? (
                    <p
                        data-shop-lead=""
                        className={cn(
                            "text-site-body mt-3 max-w-[620px] text-[16px] leading-[1.6] [text-wrap:pretty]",
                            centred && "min-[700px]:mx-auto",
                        )}
                    >
                        {lead}
                    </p>
                ) : null}
            </header>

            {when ? (
                <p
                    data-shop-when=""
                    className={cn(
                        "text-site-body mt-6 flex gap-3 text-[14.5px] leading-[1.55]",
                        centred && "min-[700px]:justify-center",
                    )}
                >
                    <ClockMark />
                    <span className="min-w-0">{when}</span>
                </p>
            ) : null}

            {products.length === 0 ? (
                <ShopEmpty
                    business={business}
                    reach={reach}
                    askHref={askHref}
                    button={control}
                />
            ) : (
                <>
                    <div
                        data-shop-bar=""
                        className="border-site-border mt-7 flex min-w-0 flex-col gap-3 border-y py-4 min-[700px]:flex-row min-[700px]:items-center min-[700px]:gap-4"
                    >
                        {/* Chips only when there is a choice: 2+ categories. */}
                        {categories.length > 1 ? (
                            <div
                                role="radiogroup"
                                aria-label="Category"
                                className="-mx-[var(--site-page-margin,20px)] flex min-w-0 gap-2 overflow-x-auto px-[var(--site-page-margin,20px)] min-[700px]:mx-0 min-[700px]:flex-wrap min-[700px]:px-0"
                            >
                                {[null, ...categories].map((name) => {
                                    const on = picked === name;
                                    return (
                                        <button
                                            key={name ?? ""}
                                            type="button"
                                            role="radio"
                                            aria-checked={on}
                                            onClick={() => {
                                                setTapped(name);
                                                keepCategory(name);
                                            }}
                                            className={cn(
                                                "rounded-site min-h-11 shrink-0 cursor-pointer whitespace-nowrap border px-4 text-[15px] font-medium",
                                                LOOK_RING,
                                                LOOK_EASE,
                                                on
                                                    ? "border-site-fg bg-site-fg text-site-bg"
                                                    : "border-site-rule text-site-fg hover:bg-[color-mix(in_srgb,hsl(var(--site-fg))_6%,transparent)]",
                                            )}
                                        >
                                            {name ?? "Everything"}
                                        </button>
                                    );
                                })}
                            </div>
                        ) : null}
                        <div className="flex min-w-0 items-center justify-between gap-3 min-[700px]:ml-auto min-[700px]:shrink-0 min-[700px]:gap-4">
                            <span
                                data-shop-count=""
                                className="text-site-muted shrink-0 text-[15px]"
                            >
                                {count === 1 ? "1 item" : `${count} items`}
                            </span>
                            <SortSelect value={sort} />
                        </div>
                    </div>
                    <ul data-shop-grid={look} className={SHOP_GRID}>
                        {shown.map((p, index) => {
                            const amount = browsePriceWords(
                                formatAmount(p.price, p.currency, locale),
                                p.gstAdded === true,
                                taxWordOf(site),
                            );
                            const price = p.priceFrom
                                ? `From ${amount}`
                                : amount;
                            const saving = cardSaving(p);
                            const href = `${basePath}/${encodeURIComponent(p.slug)}`;
                            const listingId = p.listingId;
                            const canAdd = Boolean(bagSite && listingId);
                            const choose = p.soldOut
                                ? null
                                : chooseLabel(p.variantTitles, p.optionName);
                            const held = heldOf(p);
                            const room =
                                !p.soldOut && roomInBag(p.bagLeft, held);
                            // Live reads its counts in the browser; else
                            // the card's own "Only N left" (LOW).
                            const left =
                                look === "live"
                                    ? live.data && showsCount(live.status)
                                        ? leftWords(live.data[p.slug])
                                        : null
                                    : !p.soldOut &&
                                        typeof p.bagLeft === "number" &&
                                        p.bagLeft > 0
                                      ? `Only ${p.bagLeft} left`
                                      : null;

                            const action = p.soldOut ? (
                                <span className="flex min-h-11 flex-wrap items-center gap-x-4">
                                    <span
                                        data-sold-out=""
                                        className="text-site-fg text-[14px] font-semibold"
                                    >
                                        Sold out
                                    </span>
                                    {askHref ? (
                                        <a
                                            href={askHref}
                                            aria-label={`Ask about ${p.name}`}
                                            className={shape.link}
                                        >
                                            Ask about it
                                        </a>
                                    ) : null}
                                </span>
                            ) : !bagSite || !listingId ? (
                                askAbout && askHref ? (
                                    <a
                                        href={askAboutHref(askHref, p.name)}
                                        aria-label={`Ask about ordering ${p.name}`}
                                        className={control}
                                    >
                                        Ask about ordering
                                    </a>
                                ) : null
                            ) : canAdd && (p.quickAdd?.length ?? 0) >= 2 ? (
                                <QuickAdd
                                    product={{ ...p, listingId }}
                                    bagSite={bagSite}
                                    toggleClass={control}
                                    optionClass={control}
                                />
                            ) : choose ? (
                                <a
                                    href={href}
                                    aria-label={`${choose} for ${p.name}`}
                                    className={control}
                                >
                                    {choose}
                                </a>
                            ) : held > 0 ? (
                                <BagStepper
                                    name={p.name}
                                    quantity={held}
                                    canAdd={room}
                                    onChange={(next) => change(p, next)}
                                    className="w-full justify-between"
                                />
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => change(p, 1)}
                                    aria-label={`Add ${p.name} to your bag`}
                                    className={control}
                                >
                                    Add to bag
                                </button>
                            );

                            const photo = p.image ? (
                                <img
                                    src={p.image.url}
                                    alt={p.image.alt}
                                    width={600}
                                    height={600}
                                    {...siteImage(
                                        index < 4 ? "above" : "below",
                                        {
                                            src: p.image.url,
                                            width: p.image.width,
                                            placeholder: p.image.placeholder,
                                            widths: p.image.widths,
                                            sizes: "(min-width: 1000px) 25vw, (min-width: 700px) 33vw, 50vw",
                                        },
                                    )}
                                    className="h-full w-full object-cover"
                                />
                            ) : anyPhoto ? (
                                <NamePlate
                                    name={p.name}
                                    className="h-full w-full"
                                />
                            ) : null;

                            return (
                                <li
                                    key={p.slug}
                                    className="relative flex min-w-0 flex-col gap-2"
                                >
                                    {photo ? (
                                        <a
                                            href={href}
                                            tabIndex={-1}
                                            aria-hidden="true"
                                            className="rounded-site-photo bg-site-surface block aspect-square overflow-hidden"
                                        >
                                            {photo}
                                        </a>
                                    ) : null}
                                    <span className="mt-1 flex min-w-0 flex-col gap-0.5 min-[700px]:flex-row min-[700px]:items-baseline min-[700px]:justify-between min-[700px]:gap-3">
                                        <h2
                                            className={cn(
                                                "font-site-heading text-site-fg m-0 min-w-0 text-[calc(1.1875rem*var(--site-heading-scale,1))] leading-tight [overflow-wrap:anywhere] min-[700px]:text-[calc(1.375rem*var(--site-heading-scale,1))]",
                                                look === "folio" &&
                                                    "font-light",
                                                look === "live" && "font-bold",
                                            )}
                                        >
                                            <a
                                                href={href}
                                                className={cn(
                                                    "rounded-sm hover:underline",
                                                    LOOK_RING,
                                                )}
                                            >
                                                {p.name}
                                            </a>
                                        </h2>
                                        <span className="text-site-fg shrink-0 text-[16px] font-semibold tabular-nums">
                                            {price}
                                        </span>
                                    </span>
                                    {saving ? (
                                        <MrpLine
                                            saving={saving}
                                            currency={p.currency}
                                            locale={locale}
                                        />
                                    ) : null}
                                    {p.blurb ? (
                                        <span className="text-site-body line-clamp-2 text-[14px] leading-[1.5] min-[700px]:text-[15px]">
                                            {p.blurb}
                                        </span>
                                    ) : null}
                                    {/* Reserved height under Live: a count
                                        that arrives moves nothing. */}
                                    {left || look === "live" ? (
                                        <span
                                            data-left=""
                                            className="text-site-fg min-h-5 text-[14px] font-semibold"
                                        >
                                            {left}
                                        </span>
                                    ) : null}
                                    {p.preOrder && !p.soldOut ? (
                                        <span
                                            data-pre-order=""
                                            className="text-site-accent-text text-[14px] font-semibold"
                                        >
                                            {preOrderWords(
                                                p.preOrder,
                                                p.currency,
                                                locale,
                                            )}
                                        </span>
                                    ) : null}
                                    {action ? (
                                        <span className="mt-auto flex pt-2">
                                            {action}
                                        </span>
                                    ) : null}
                                </li>
                            );
                        })}
                    </ul>
                </>
            )}

            {full ? (
                <p
                    role="status"
                    className="text-site-fg mt-6 text-[14.5px] font-semibold"
                >
                    Your bag is full. Take something out to add this.
                </p>
            ) : null}
        </section>
    );
}

/**
 * Nothing on sale (audit #18): said plainly, with a way forward from the
 * contact settings: Call, WhatsApp and Message, each only when it exists.
 */
function ShopEmpty({
    business,
    reach,
    askHref,
    button,
}: {
    business: string | null;
    reach: BusinessReach | null;
    askHref: string | null;
    button: string;
}) {
    const ways = [
        reach?.phone ? { label: "Call", href: `tel:${reach.phone}` } : null,
        reach?.whatsapp ? { label: "WhatsApp", href: reach.whatsapp } : null,
        askHref ? { label: "Message", href: askHref } : null,
    ].filter((w): w is { label: string; href: string } => w !== null);
    return (
        <div
            data-shop-empty=""
            className="border-site-border mt-8 flex flex-col items-center gap-3 border-y px-2 py-14 text-center"
        >
            <h2 className="font-site-heading text-site-fg text-[calc(1.625rem*var(--site-heading-scale,1))] leading-tight">
                No products yet
            </h2>
            <p className="text-site-body max-w-[34rem] text-base leading-[1.55]">
                {business
                    ? `${business} hasn't put anything on sale here yet. Come back soon.`
                    : "Nothing is on sale here yet. Come back soon."}
            </p>
            {ways.length > 0 ? (
                <div className="mt-2 flex flex-wrap justify-center gap-2.5">
                    {ways.map((w) => (
                        <a
                            key={w.label}
                            href={w.href}
                            {...(w.label === "WhatsApp"
                                ? {
                                      target: "_blank",
                                      rel: "noopener noreferrer",
                                  }
                                : {})}
                            className={cn(button, "w-auto px-5")}
                        >
                            {w.label}
                        </a>
                    ))}
                </div>
            ) : null}
        </div>
    );
}

/** "MRP ₹720 · 10% off" ("Was $720" on Global), the price struck through. */
function MrpLine({
    saving,
    currency,
    locale,
}: {
    saving: NonNullable<ReturnType<typeof cardSaving>>;
    currency: string;
    locale?: string;
}) {
    const word = struckWordOf(useSiteBusiness(), true);
    return (
        <span data-card-mrp="" className="text-site-body text-[13.5px]">
            {word}{" "}
            <span className="line-through">
                {formatAmount(saving.mrp, currency, locale)}
            </span>
            {saving.percent > 0 ? ` · ${saving.percent}% off` : null}
        </span>
    );
}
