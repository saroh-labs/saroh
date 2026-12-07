import type { ReorderListing } from "./account-reorder";
import { offeredLine } from "./account-reorder";

/** Order again (U2): which of an order's lines can go back in the bag. */

function listing(over: Partial<ReorderListing> = {}): ReorderListing {
    return {
        id: "listing_1",
        productId: "p1",
        soldOutAt: null,
        variants: [{ variantId: "v1" }, { variantId: "v2" }],
        product: {
            stockTracked: false,
            variants: [{ id: "v1" }, { id: "v2" }],
        },
        ...over,
    };
}

const shelf = (variantId: string | null, onHand: number) => ({
    productId: "p1",
    variantId,
    onHand,
    promised: 0,
    lowStockAlert: null,
});

describe("offeredLine (U2)", () => {
    it("a line whose product and option are still listed here is its listing", () => {
        expect(
            offeredLine(
                { productId: "p1", variantId: "v1" },
                [listing()],
                [],
                true,
            ),
        ).toBe("listing_1");
    });

    it("no listing here (archived, unlisted, another storefront) is not offered", () => {
        expect(
            offeredLine({ productId: "p1", variantId: "v1" }, [], [], true),
        ).toBeNull();
        expect(
            offeredLine(
                { productId: null, variantId: null },
                [listing()],
                [],
                true,
            ),
        ).toBeNull();
    });

    it("an option no longer listed here, or gone, is not offered", () => {
        const one = listing({ variants: [{ variantId: "v2" }] });
        expect(
            offeredLine({ productId: "p1", variantId: "v1" }, [one], [], true),
        ).toBeNull();
        expect(
            offeredLine(
                { productId: "p1", variantId: "v9" },
                [listing()],
                [],
                true,
            ),
        ).toBeNull();
    });

    it("bought without an option: only while the product still has none", () => {
        const plain = listing({
            variants: [],
            product: { stockTracked: false, variants: [] },
        });
        expect(
            offeredLine(
                { productId: "p1", variantId: null },
                [plain],
                [],
                true,
            ),
        ).toBe("listing_1");
        expect(
            offeredLine(
                { productId: "p1", variantId: null },
                [listing()],
                [],
                true,
            ),
        ).toBeNull();
    });

    it("sold out, marked or counted, is not offered", () => {
        expect(
            offeredLine(
                { productId: "p1", variantId: "v1" },
                [listing({ soldOutAt: new Date() })],
                [],
                true,
            ),
        ).toBeNull();
        const tracked = listing({
            product: { stockTracked: true, variants: [{ id: "v1" }] },
            variants: [{ variantId: "v1" }],
        });
        expect(
            offeredLine(
                { productId: "p1", variantId: "v1" },
                [tracked],
                [shelf("v1", 0)],
                true,
            ),
        ).toBeNull();
        expect(
            offeredLine(
                { productId: "p1", variantId: "v1" },
                [tracked],
                [shelf("v1", 4)],
                true,
            ),
        ).toBe("listing_1");
        // The business counts no stock: a count of none says nothing.
        expect(
            offeredLine(
                { productId: "p1", variantId: "v1" },
                [tracked],
                [shelf("v1", 0)],
                false,
            ),
        ).toBe("listing_1");
    });
});
