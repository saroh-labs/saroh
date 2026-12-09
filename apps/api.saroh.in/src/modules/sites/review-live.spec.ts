// Copied product reviews read live: a published one shows, a hidden or
// deleted one is dropped, a hand-written one stays, and another business's
// id is ignored (the read is scoped to the site's own business).
jest.mock("@saroh/database", () => ({
    prisma: { productReview: { findMany: jest.fn(), groupBy: jest.fn() } },
}));

import { prisma } from "@saroh/database";

import { liveReviewSnapshot } from "./review-live";

const find = prisma.productReview.findMany as jest.Mock;
const group = prisma.productReview.groupBy as jest.Mock;

const snap = (items: unknown[]) => ({
    pages: [
        {
            path: "/",
            sections: [
                { type: "hero", content: {} },
                { type: "testimonials", content: { items } },
            ],
        },
    ],
    keys: { "/": { id: "p", sections: ["k0", "k1"] } },
});
const items = (s: unknown) =>
    (
        s as {
            pages: { sections: { content: { items: { name: string }[] } }[] }[];
        }
    ).pages[0]?.sections[1]?.content.items.map((i) => i.name);

const mine = { quote: "q", name: "Mine", reviewId: "r_ok" };
const hidden = { quote: "q", name: "Hidden", reviewId: "r_hidden" };
const typed = { quote: "q", name: "Typed" };
const other = { quote: "q", name: "Other", reviewId: "r_other_org" };
/** A live row as the read returns it. */
const row = {
    id: "r_ok",
    productId: "p_1",
    createdAt: new Date("2026-12-02T10:00:00.000Z"),
    productName: "Assam",
    reply: null,
};
const mineLive = {
    ...mine,
    reviewedAt: "2026-12-02T10:00:00.000Z",
    productName: "Assam",
};

describe("copied reviews, read live", () => {
    beforeEach(() => {
        find.mockReset();
        group.mockReset();
    });

    it("reads once, scoped to the business and to published, and keeps published and hand-written", async () => {
        find.mockResolvedValue([{ id: "r_ok" }]);
        const out = await liveReviewSnapshot(
            snap([mine, hidden, typed, other]),
            "org_1",
        );
        expect(find).toHaveBeenCalledTimes(1);
        expect(find).toHaveBeenCalledWith({
            where: {
                organizationId: "org_1",
                status: "PUBLISHED",
                id: { in: ["r_ok", "r_hidden", "r_other_org"] },
            },
            select: {
                id: true,
                productId: true,
                createdAt: true,
                productName: true,
                reply: true,
            },
        });
        // Hidden/deleted dropped; another business's id isn't returned by
        // the scoped read, so it is dropped too.
        expect(items(out)).toEqual(["Mine", "Typed"]);
        // Not the reviews layout: no average is read.
        expect(group).not.toHaveBeenCalled();
    });

    it("drops a section left empty, with its key", async () => {
        find.mockResolvedValue([]);
        const out = (await liveReviewSnapshot(snap([hidden]), "org_1")) as {
            pages: { sections: unknown[] }[];
            keys: Record<string, { sections: string[] }>;
        };
        expect(out.pages[0]?.sections).toHaveLength(1);
        expect(out.keys["/"]?.sections).toEqual(["k0"]);
    });

    it("returns a snapshot with no copied review untouched, with no read", async () => {
        const plain = snap([typed]);
        await expect(liveReviewSnapshot(plain, "org_1")).resolves.toBe(plain);
        expect(find).not.toHaveBeenCalled();
    });

    describe("the reviews layout's average and count", () => {
        const reviewsSnap = (list: unknown[]) => {
            const s = snap(list);
            (
                s.pages[0].sections[1].content as Record<string, unknown>
            ).variant = "reviews";
            return s;
        };
        const content = (s: unknown) =>
            (
                s as {
                    pages: {
                        sections: { content: Record<string, unknown> }[];
                    }[];
                }
            ).pages[0]?.sections[1]?.content;

        it("adds its products' published average and count, read scoped to the business", async () => {
            find.mockResolvedValue([row]);
            group.mockResolvedValue([
                { productId: "p_1", rating: 5, _count: { _all: 3 } },
                { productId: "p_1", rating: 4, _count: { _all: 1 } },
            ]);
            const out = await liveReviewSnapshot(
                reviewsSnap([mine, hidden, other, typed]),
                "org_1",
            );
            expect(group).toHaveBeenCalledWith({
                by: ["productId", "rating"],
                where: {
                    organizationId: "org_1",
                    status: "PUBLISHED",
                    productId: { in: ["p_1"] },
                },
                _count: { _all: true },
            });
            // A hidden or another business's pick is gone, even when picked.
            expect(items(out)).toEqual(["Mine", "Typed"]);
            expect(content(out)?.reviewSummary).toEqual({
                average: 4.8,
                count: 4,
                byStar: [0, 0, 0, 1, 3],
            });
        });

        it("adds each pick's date, product and the merchant's reply", async () => {
            find.mockResolvedValue([
                {
                    id: "r_ok",
                    productId: "p_1",
                    createdAt: new Date("2026-12-02T10:00:00.000Z"),
                    productName: "Mangalam Assam, 250 g",
                    reply: " Thank you. ",
                },
            ]);
            group.mockResolvedValue([
                { productId: "p_1", rating: 5, _count: { _all: 1 } },
            ]);
            const out = await liveReviewSnapshot(
                reviewsSnap([mine, typed]),
                "org_1",
            );
            expect(content(out)?.items).toEqual([
                {
                    ...mine,
                    reviewedAt: "2026-12-02T10:00:00.000Z",
                    productName: "Mangalam Assam, 250 g",
                    reply: "Thank you.",
                },
                typed,
            ]);
        });

        it("carries only the copied words and the numbers: no email or phone", async () => {
            find.mockResolvedValue([row]);
            group.mockResolvedValue([
                { productId: "p_1", rating: 5, _count: { _all: 1 } },
            ]);
            const out = await liveReviewSnapshot(reviewsSnap([mine]), "org_1");
            // The live read selects no reviewer detail at all: only what the
            // product page already shows (its date, product and reply).
            expect(find.mock.calls[0][0].select).toEqual({
                id: true,
                productId: true,
                createdAt: true,
                productName: true,
                reply: true,
            });
            expect(content(out)).toEqual({
                variant: "reviews",
                items: [mineLive],
                reviewSummary: {
                    average: 5,
                    count: 1,
                    byStar: [0, 0, 0, 0, 1],
                },
            });
        });

        it("shows no average when none of its picks is still published", async () => {
            find.mockResolvedValue([]);
            const out = await liveReviewSnapshot(
                reviewsSnap([hidden, typed]),
                "org_1",
            );
            expect(group).not.toHaveBeenCalled();
            expect(content(out)).not.toHaveProperty("reviewSummary");
        });

        it("shows no average for a product with no published review", async () => {
            find.mockResolvedValue([row]);
            group.mockResolvedValue([]);
            const out = await liveReviewSnapshot(reviewsSnap([mine]), "org_1");
            expect(content(out)).not.toHaveProperty("reviewSummary");
        });
    });
});
