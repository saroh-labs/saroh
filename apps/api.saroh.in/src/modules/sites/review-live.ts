import { prisma } from "@saroh/database";

import { ratingSummary } from "../products/product-overview";

/**
 * Copied product reviews, read live. A review the merchant picked into a
 * Testimonials section keeps its `reviewId`; on every public read it shows
 * only while that review is still published in the site's own business, so
 * one the customer or merchant hid, or that was deleted, leaves the live
 * site at once, without a publish. A hand-written testimonial (no
 * `reviewId`) is drawn as written. A snapshot with no copied review is
 * returned untouched, the same object, and costs no read.
 *
 * A section in the `reviews` layout also gets `reviewSummary` (average,
 * count and how many at each star, of every published review of the
 * products its picked reviews are of), and each picked review its date, the
 * product's name and the merchant's public reply (5 Dec board FTB-Proof D),
 * read in the same pass: no publish, no revalidation.
 */

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj =>
    v !== null && typeof v === "object" && !Array.isArray(v);

const reviewIdOf = (item: unknown): string | null =>
    isObj(item) && typeof item.reviewId === "string" && item.reviewId !== ""
        ? item.reviewId
        : null;

const isTestimonials = (s: unknown): s is Obj & { content: Obj } =>
    isObj(s) && s.type === "testimonials" && isObj(s.content);

const itemsOf = (s: Obj): unknown[] => {
    const items = (s.content as Obj).items;
    return Array.isArray(items) ? items : [];
};

function pagesOf(snapshot: unknown): Obj[] {
    const pages = isObj(snapshot) ? snapshot.pages : null;
    return Array.isArray(pages) ? pages.filter(isObj) : [];
}

/** Every review id a snapshot's Testimonials sections copy. */
export function copiedReviewIds(snapshot: unknown): Set<string> {
    const ids = new Set<string>();
    for (const page of pagesOf(snapshot)) {
        const sections = Array.isArray(page.sections) ? page.sections : [];
        for (const s of sections.filter(isTestimonials)) {
            for (const item of itemsOf(s)) {
                const id = reviewIdOf(item);
                if (id) ids.add(id);
            }
        }
    }
    return ids;
}

/**
 * The snapshot with each copied review not in `live` dropped. A section left
 * with no testimonial goes too (with its key, which runs parallel to the
 * page's sections).
 */
export function withLiveReviews(snapshot: unknown, live: Set<string>): unknown {
    if (!isObj(snapshot) || !Array.isArray(snapshot.pages)) return snapshot;
    const keys = isObj(snapshot.keys) ? snapshot.keys : {};
    const nextKeys: Obj = { ...keys };
    const pages = snapshot.pages.map((page: unknown) => {
        if (!isObj(page) || !Array.isArray(page.sections)) return page;
        const kept: number[] = [];
        const sections: unknown[] = [];
        page.sections.forEach((s: unknown, i: number) => {
            if (!isTestimonials(s)) {
                kept.push(i);
                sections.push(s);
                return;
            }
            const items = itemsOf(s);
            const shown = items.filter((it) => {
                const id = reviewIdOf(it);
                return id === null || live.has(id);
            });
            if (shown.length === 0 && items.length > 0) return;
            kept.push(i);
            sections.push(
                shown.length === items.length
                    ? s
                    : { ...s, content: { ...s.content, items: shown } },
            );
        });
        const entry = typeof page.path === "string" ? keys[page.path] : null;
        if (
            kept.length < page.sections.length &&
            isObj(entry) &&
            Array.isArray(entry.sections)
        ) {
            nextKeys[page.path as string] = {
                ...entry,
                sections: kept.map((i) => (entry.sections as unknown[])[i]),
            };
        }
        return { ...page, sections };
    });
    return {
        ...snapshot,
        pages,
        ...(isObj(snapshot.keys) ? { keys: nextKeys } : {}),
    };
}

/** The average and count a `reviews` layout shows, by its products. */
export interface ReviewSummary {
    average: number;
    count: number;
    /** How many at one to five stars, in that order. */
    byStar: number[];
}

/** What a `reviews` layout shows beside one picked review, all public. */
export interface ReviewFacts {
    productId: string | null;
    createdAt: Date;
    productName: string;
    reply: string | null;
}

/**
 * Each `reviews`-layout Testimonials section with `reviewSummary` set from
 * the products its (live) picked reviews are of. `productOf` maps a live
 * review id to its product; `stars` is the published count per product and
 * star. A section whose products have no published review gets none.
 * `facts`, when given, adds each picked review's date, product and reply.
 */
export function withReviewSummaries(
    snapshot: unknown,
    productOf: Map<string, string>,
    stars: {
        productId: string | null;
        rating: number;
        _count: { _all: number };
    }[],
    facts: Map<string, ReviewFacts> = new Map(),
): unknown {
    if (!isObj(snapshot) || !Array.isArray(snapshot.pages)) return snapshot;
    const pages = snapshot.pages.map((page: unknown) => {
        if (!isObj(page) || !Array.isArray(page.sections)) return page;
        const sections = page.sections.map((s: unknown) => {
            if (!isTestimonials(s) || s.content.variant !== "reviews") return s;
            const products = new Set(
                itemsOf(s).map((it) => productOf.get(reviewIdOf(it) ?? "")),
            );
            const { average, count, distribution } = ratingSummary(
                stars.filter((r) => r.productId && products.has(r.productId)),
            );
            if (average === null || count === 0) return s;
            const reviewSummary: ReviewSummary = {
                average,
                count,
                byStar: [...distribution],
            };
            const items = itemsOf(s).map((it) => {
                const fact = facts.get(reviewIdOf(it) ?? "");
                if (!fact || !isObj(it)) return it;
                return {
                    ...it,
                    reviewedAt: fact.createdAt.toISOString(),
                    productName: fact.productName,
                    ...(fact.reply?.trim() ? { reply: fact.reply.trim() } : {}),
                };
            });
            return { ...s, content: { ...s.content, items, reviewSummary } };
        });
        return { ...page, sections };
    });
    return { ...snapshot, pages };
}

/** The snapshot as it reads now: batched reads, scoped to the business. */
export async function liveReviewSnapshot(
    snapshot: unknown,
    organizationId: string,
): Promise<unknown> {
    const ids = copiedReviewIds(snapshot);
    if (ids.size === 0) return snapshot;
    const rows = await prisma.productReview.findMany({
        where: { organizationId, status: "PUBLISHED", id: { in: [...ids] } },
        // Public facts only: the product page shows the same reply and date.
        select: {
            id: true,
            productId: true,
            createdAt: true,
            productName: true,
            reply: true,
        },
    });
    const live = withLiveReviews(snapshot, new Set(rows.map((r) => r.id)));
    const productOf = new Map<string, string>();
    for (const r of rows) if (r.productId) productOf.set(r.id, r.productId);
    const facts = new Map(rows.map((r) => [r.id, r]));
    const wanted = summaryProducts(live, productOf);
    if (wanted.size === 0) return live;
    const stars = await prisma.productReview.groupBy({
        by: ["productId", "rating"],
        where: {
            organizationId,
            status: "PUBLISHED",
            productId: { in: [...wanted] },
        },
        _count: { _all: true },
    });
    return withReviewSummaries(live, productOf, stars, facts);
}

/** The products whose average a `reviews`-layout section will show. */
function summaryProducts(
    snapshot: unknown,
    productOf: Map<string, string>,
): Set<string> {
    const products = new Set<string>();
    for (const page of pagesOf(snapshot)) {
        const sections = Array.isArray(page.sections) ? page.sections : [];
        for (const s of sections.filter(isTestimonials)) {
            if (s.content.variant !== "reviews") continue;
            for (const item of itemsOf(s)) {
                const product = productOf.get(reviewIdOf(item) ?? "");
                if (product) products.add(product);
            }
        }
    }
    return products;
}
