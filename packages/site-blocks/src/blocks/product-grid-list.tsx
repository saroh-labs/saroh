import { browsePriceWords } from "../lib/gst-price";
import { formatAmount } from "../lib/money";
import { siteImage } from "../lib/site-image";
import { cn } from "../lib/utils";
import { NamePlate } from "../product/name-plate";
import { chooseLabel, optionSummary } from "../product/option-summary";
import type { ShopListingCard } from "../product/shop-listing";
import { SiteLink } from "../site-link";
import { ctaClasses } from "./cta";

/**
 * The Product grid's `list` layout (5 Dec boards, Product grid D): one
 * product a row, ruled between, with a small square photo, the name and its
 * line, the price and the row's button side by side. On a phone the photo
 * sits beside the words and the price, and the button takes the row's width
 * under them, 44px tall.
 *
 * The row's button is the grid's order control when the merchant turned on
 * Add from the card; otherwise it opens the product page, saying "Choose
 * size" for a product with options, or the merchant's own button words.
 * Sold out and Pre-order are said in words. Drawn from `--site-*` only.
 */

export interface ListShow {
    price: boolean;
    photo: boolean;
    line: boolean;
    label: string | null;
    preorder: string | null;
    /** The row button's style (5 Dec); absent, the row's own outline. */
    buttonStyle?: string | null;
}

const focusRing =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-accent focus-visible:ring-offset-2 focus-visible:ring-offset-site-bg";

const button =
    "border-site-rule text-site-fg inline-flex min-h-11 w-full items-center justify-center rounded-[var(--site-radius)] border px-3.5 text-[15px] font-semibold";

/** The row button's classes: a section button's style, or the row's own. */
function rowButton(style: string | null | undefined): string {
    return style === "primary" ||
        style === "secondary" ||
        style === "soft" ||
        style === "link"
        ? cn(ctaClasses(style), "min-h-11 w-full")
        : button;
}

export function ListRows({
    products,
    show,
    base,
    line,
    order,
}: {
    products: ShopListingCard[];
    show: ListShow;
    /** Where product pages live; null draws the rows without links. */
    base: string | null;
    /** The row's line from a product's blurb (the grid's own rule). */
    line: (blurb: string | null) => string | null;
    /** Add to bag from the row (DEC-237); null when it is off. */
    order: ((p: ShopListingCard) => React.ReactNode) | null;
}) {
    return (
        <ul data-product-list="" className="border-site-border border-t">
            {products.map((p) => {
                const href =
                    base !== null
                        ? `${base}/${encodeURIComponent(p.slug)}`
                        : null;
                const amount = browsePriceWords(
                    formatAmount(p.price, p.currency),
                    p.gstAdded === true,
                );
                const words = show.line ? line(p.blurb) : null;
                const eyebrow = optionSummary(p.variantTitles, p.optionName);
                // Several options are chosen on the product's page, as the
                // stepper itself says (it draws nothing for them).
                const choose = chooseLabel(p.variantTitles, p.optionName);
                const control = choose ? null : (order?.(p) ?? null);
                const opens = control === null ? (choose ?? show.label) : null;
                return (
                    <li
                        key={p.slug}
                        className={cn(
                            "border-site-border text-site-fg grid items-start gap-x-4 gap-y-3 border-b py-4 sm:items-center sm:gap-x-7 sm:py-5",
                            show.photo
                                ? "grid-cols-[88px_minmax(0,1fr)] sm:grid-cols-[120px_minmax(0,1fr)_140px_180px]"
                                : "grid-cols-1 sm:grid-cols-[minmax(0,1fr)_140px_180px]",
                        )}
                    >
                        {show.photo ? <Photo product={p} href={href} /> : null}
                        <div className="grid min-w-0 content-start gap-1">
                            {eyebrow ? (
                                <span className="text-site-muted text-[12px] font-semibold uppercase tracking-[0.08em]">
                                    {eyebrow}
                                </span>
                            ) : null}
                            <h3 className="font-site-heading text-[calc(1.5rem*var(--site-heading-scale))] font-semibold leading-tight tracking-[-0.015em] [overflow-wrap:break-word]">
                                {href !== null ? (
                                    <SiteLink
                                        href={href}
                                        className={cn(
                                            "rounded-sm underline-offset-4 hover:underline",
                                            focusRing,
                                        )}
                                    >
                                        {p.name}
                                    </SiteLink>
                                ) : (
                                    p.name
                                )}
                            </h3>
                            {words ? (
                                <p className="text-site-muted text-[16px] leading-normal [text-wrap:pretty]">
                                    {words}
                                </p>
                            ) : null}
                            {p.soldOut || show.preorder ? (
                                <span className="mt-0.5 flex flex-wrap gap-2">
                                    {p.soldOut ? (
                                        <span className="bg-site-fg text-site-bg rounded-full px-2 py-0.5 text-[12px] font-bold">
                                            Sold out
                                        </span>
                                    ) : null}
                                    {show.preorder ? (
                                        <span
                                            data-preorder=""
                                            className="border-site-accent text-site-accent-text rounded-full border px-2 py-0.5 text-[12px] font-bold"
                                        >
                                            {show.preorder}
                                        </span>
                                    ) : null}
                                </span>
                            ) : null}
                        </div>
                        {show.price ? (
                            <span
                                className={cn(
                                    "text-[17px] font-semibold tabular-nums sm:text-right",
                                    show.photo &&
                                        "col-start-2 -mt-2 sm:col-start-auto sm:mt-0",
                                    p.soldOut && "text-site-muted",
                                )}
                            >
                                {p.priceFrom ? `From ${amount}` : amount}
                            </span>
                        ) : (
                            <span
                                aria-hidden="true"
                                className="max-sm:hidden"
                            />
                        )}
                        <div className="col-span-full min-w-0 empty:hidden sm:col-span-1">
                            {control ??
                                (opens === null ? null : href !== null ? (
                                    <SiteLink
                                        href={href}
                                        aria-label={`${opens}: ${p.name}`}
                                        className={cn(
                                            rowButton(show.buttonStyle),
                                            !show.buttonStyle &&
                                                "hover:bg-site-surface cursor-pointer transition-[background-color,transform] active:scale-[0.98]",
                                            focusRing,
                                        )}
                                    >
                                        {opens}
                                    </SiteLink>
                                ) : (
                                    // The editor's canvas: the words, going
                                    // nowhere.
                                    <span
                                        className={rowButton(show.buttonStyle)}
                                    >
                                        {opens}
                                    </span>
                                ))}
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}

/** The row's square photo, or the name panel where it has none. */
function Photo({
    product: p,
    href,
}: {
    product: ShopListingCard;
    href: string | null;
}) {
    const box = "block aspect-square w-full rounded-[var(--site-radius)]";
    const picture = p.image ? (
        <span data-site-photo="product" className="contents">
            <img
                src={p.image.url}
                alt=""
                {...siteImage("below", {
                    src: p.image.url,
                    width: p.image.width,
                    placeholder: p.image.placeholder,
                    widths: p.image.widths,
                    sizes: "120px",
                })}
                className={cn(box, "bg-site-surface object-cover")}
            />
        </span>
    ) : (
        <NamePlate name={p.name} className={box} />
    );
    // The name beside it is the link a screen reader and a keyboard use;
    // the photo is the same link for a finger, so it is skipped by both.
    return (
        <div className="row-span-2 sm:row-span-1">
            {href !== null ? (
                <SiteLink href={href} tabIndex={-1} aria-hidden="true">
                    {picture}
                </SiteLink>
            ) : (
                picture
            )}
        </div>
    );
}
