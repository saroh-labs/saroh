// Pre-order (plan 2026-12-07-001 U3, KTD-6) on a section save: switched on
// or off with its ships-from day, the product's pages redrawn (#863), and a
// day that isn't on the calendar refused. DB-free: Prisma is mocked.
jest.mock("@saroh/database", () => {
    const client = {
        product: { findFirst: jest.fn(), update: jest.fn() },
        auditEvent: { create: jest.fn() },
        $transaction: jest.fn(),
    };
    return { prisma: client };
});
jest.mock("../sites/page-cache-revalidate", () => ({
    enqueuePageRevalidation: jest.fn().mockResolvedValue(false),
}));

import { BadRequestException } from "@nestjs/common";
import { prisma } from "@saroh/database";

import { enqueuePageRevalidation } from "../sites/page-cache-revalidate";
import type { StoresService } from "../stores/stores.service";
import type { ProductScope } from "./product-access";
import { ProductsService } from "./products.service";

const db = prisma as unknown as Record<string, Record<string, jest.Mock>>;
const products = new ProductsService({} as unknown as StoresService);
const scope = {
    organizationId: "org_1",
    storeId: "st_1",
} as unknown as ProductScope;

beforeEach(() => {
    jest.clearAllMocks();
    db.product!.findFirst!.mockResolvedValue({
        name: "Linen kurta",
        slug: "linen-kurta",
        price: { toString: () => "900" },
        mrp: null,
        currency: "INR",
        gstRate: null,
        gstPriceMode: null,
        status: "PUBLISHED",
        optionId: null,
        madeHere: true,
        maker: null,
        returnsMode: "STOREFRONT",
        returnsText: null,
        shopFields: {},
        _count: { variants: 0 },
        variants: [],
    });
    db.product!.update!.mockResolvedValue({ id: "p_1" });
    (prisma.$transaction as jest.Mock).mockImplementation(
        (work: (tx: typeof db) => unknown) => work(db),
    );
    jest.spyOn(products, "getIn").mockResolvedValue({ id: "p_1" } as never);
});

it("turns pre-order on with its day, and off, redrawing the product's pages each time", async () => {
    await products.patchIn(scope, "p_1", {
        preOrder: true,
        preOrderShipsFrom: "2027-02-01",
    });
    expect(db.product!.update).toHaveBeenLastCalledWith({
        where: { id: "p_1" },
        data: {
            preOrder: true,
            preOrderShipsFrom: new Date("2027-02-01T00:00:00Z"),
        },
    });
    await products.patchIn(scope, "p_1", {
        preOrder: false,
        preOrderShipsFrom: null,
    });
    expect(db.product!.update).toHaveBeenLastCalledWith({
        where: { id: "p_1" },
        data: { preOrder: false, preOrderShipsFrom: null },
    });
    expect(enqueuePageRevalidation).toHaveBeenCalledTimes(2);
    expect(enqueuePageRevalidation).toHaveBeenLastCalledWith(prisma, {
        cause: "product",
        productIds: ["p_1"],
        organizationId: "org_1",
    });
});

it("refuses a day that isn't on the calendar, and writes nothing", async () => {
    await expect(
        products.patchIn(scope, "p_1", { preOrderShipsFrom: "2027-02-30" }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(db.product!.update).not.toHaveBeenCalled();
});

it("a null pre-order is not sent: the switch is left as it is", async () => {
    await products.patchIn(scope, "p_1", {
        preOrder: null as unknown as boolean,
        name: "Linen kurta",
    });
    expect(db.product!.update).toHaveBeenLastCalledWith({
        where: { id: "p_1" },
        data: { name: "Linen kurta" },
    });
});
