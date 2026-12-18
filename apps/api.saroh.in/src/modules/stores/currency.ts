import { BadRequestException, ConflictException } from "@nestjs/common";
import type { Prisma } from "@saroh/database";
import type { Edition } from "@saroh/edition";
import {
    currencyForCountry,
    editionProfile,
    GLOBAL_CURRENCIES,
} from "@saroh/edition";

/**
 * A business sells in one currency, and every storefront uses it (DEC-030,
 * amended 2026-09-26). A product is priced in its business's currency
 * (`Product.currency`), and a storefront says its own in `StoreSettings`.
 */

type Db = Pick<
    Prisma.TransactionClient,
    "storeSettings" | "store" | "order" | "product" | "organization"
>;

/**
 * The currency a storefront has settled on: its settings'. Null before it
 * saved any — it then reads as its latest order's, or the column default,
 * which is a guess, so nothing is refused on it.
 */
export async function storefrontCurrency(
    db: Pick<Db, "storeSettings">,
    storeId: string,
): Promise<string | null> {
    const settings = await db.storeSettings.findUnique({
        where: { storeId },
        select: { currency: true },
    });
    return settings?.currency ?? null;
}

/**
 * The business's currency, for a storefront it opens: its first
 * storefront's settings, else the currency its orders were taken in, else
 * the one its products are priced in, else what it chose at setup. Null for
 * a business with none of those yet (its first storefront chooses).
 */
export async function businessCurrency(
    db: Db,
    organizationId: string,
): Promise<string | null> {
    const first = await db.store.findFirst({
        where: { organizationId, deletedAt: null, settings: { isNot: null } },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: { settings: { select: { currency: true } } },
    });
    if (first?.settings) return first.settings.currency;
    const order = await db.order.findFirst({
        where: { organizationId },
        orderBy: { createdAt: "desc" },
        select: { currency: true },
    });
    if (order) return order.currency;
    const product = await db.product.findFirst({
        where: { organizationId },
        orderBy: { createdAt: "asc" },
        select: { currency: true },
    });
    if (product) return product.currency;
    const organization = await db.organization.findUnique({
        where: { id: organizationId },
        select: { currency: true },
    });
    return organization?.currency ?? null;
}

/**
 * The currencies a business may sell in, asked from its edition (DEC-204):
 * India's own for a business there; for one that chose its country at
 * setup, the currency it chose then, or, from before that was asked, any
 * that setup offers. The first is what a new storefront takes.
 */
export function allowedCurrencies(organization: {
    edition: Edition;
    currency: string | null;
}): readonly string[] {
    if (editionProfile(organization.edition).businessCountry === "india-only")
        return [currencyForCountry("IN")];
    return organization.currency ? [organization.currency] : GLOBAL_CURRENCIES;
}

/**
 * Refuse (400) moving a storefront to a currency its business can't sell
 * in. Only a change is asked, so a storefront saved with another before
 * keeps it and can still save the rest.
 */
export async function assertCurrencyAllowed(
    db: Pick<Db, "organization">,
    input: { organizationId: string; currency: string },
): Promise<void> {
    const organization = await db.organization.findUnique({
        where: { id: input.organizationId },
        select: { edition: true, currency: true },
    });
    if (!organization) return;
    const allowed = allowedCurrencies(organization);
    if (allowed.includes(input.currency)) return;
    throw new BadRequestException({
        message:
            allowed.length === 1
                ? `Your business sells in ${allowed[0]}, at every location.`
                : "Choose one of the currencies listed.",
        field: "currency",
    });
}

/**
 * The currency a new storefront, or a product with none given, takes: the
 * business's (DEC-030), else its edition's own. Never the column's USD.
 */
export async function currencyForNew(
    db: Db,
    organizationId: string,
): Promise<string | null> {
    const settled = await businessCurrency(db, organizationId);
    if (settled) return settled;
    const organization = await db.organization.findUnique({
        where: { id: organizationId },
        select: { edition: true, currency: true },
    });
    return organization ? (allowedCurrencies(organization)[0] ?? null) : null;
}

/** Why a product can't be sold at a storefront in another currency. */
export function currencyMismatch(input: {
    product: string;
    productCurrency: string;
    storefront: string;
    storefrontCurrency: string;
}): string {
    return `${input.product} is priced in ${input.productCurrency}, but ${input.storefront} sells in ${input.storefrontCurrency}. A business sells in one currency at every location.`;
}

/**
 * Refuse (409) selling a product at a storefront whose currency differs
 * from the product's. A storefront that hasn't settled its currency yet
 * (no settings) is not refused.
 */
export async function assertSameCurrency(
    db: Pick<Db, "storeSettings" | "store">,
    input: {
        storeId: string;
        product: { name: string; currency: string };
        field?: string;
    },
): Promise<void> {
    const currency = await storefrontCurrency(db, input.storeId);
    if (currency === null || currency === input.product.currency) return;
    const store = await db.store.findUnique({
        where: { id: input.storeId },
        select: { name: true },
    });
    throw new ConflictException({
        message: currencyMismatch({
            product: input.product.name,
            productCurrency: input.product.currency,
            storefront: store?.name ?? "this location",
            storefrontCurrency: currency,
        }),
        field: input.field ?? "storeId",
    });
}

/**
 * Refuse (409) moving a product to `currency` while a storefront that sells
 * it uses another. A save that leaves currency out never reaches here: the
 * product keeps the one it has.
 */
export async function assertCurrencyChangeAllowed(
    db: Pick<
        Prisma.TransactionClient,
        "storeSettings" | "store" | "productListing"
    >,
    input: { productId: string; name: string; currency: string },
): Promise<void> {
    const listings = await db.productListing.findMany({
        where: { productId: input.productId },
        orderBy: { storeId: "asc" },
        select: { storeId: true },
    });
    for (const { storeId } of listings) {
        await assertSameCurrency(db, {
            storeId,
            product: { name: input.name, currency: input.currency },
            field: "currency",
        });
    }
}

/**
 * What a new product made at `storeId` is priced in when no currency is
 * given: the storefront's, else the business's (DEC-030), else its
 * edition's own. Null only for a business that can't be read.
 */
export async function defaultProductCurrency(
    db: Db,
    input: { storeId: string; organizationId: string },
): Promise<string | null> {
    return (
        (await storefrontCurrency(db, input.storeId)) ??
        (await currencyForNew(db, input.organizationId))
    );
}
