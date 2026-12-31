// A key that may make orders names an existing customer only if it may also
// read customers (L3-2). The services are doubles; no database.
jest.mock("../../common/guards/better-auth.guard", () => ({
    BetterAuthGuard: class BetterAuthGuard {},
}));
jest.mock("@saroh/auth", () => ({ isTrustedOrigin: () => false }));
jest.mock("./v1-reads", () => ({
    onlyStorefront: jest.fn(() => Promise.resolve("store_1")),
    storefrontOf: jest.fn(() => Promise.resolve("store_1")),
    orderById: jest.fn(() => Promise.resolve({ id: "order_1" })),
    orderStorefront: jest.fn(() => Promise.resolve("store_1")),
    ordersPage: jest.fn(),
}));

import type { CreateOrderBody } from "@saroh/api-contract";

import type { IdempotencyService } from "../../common/idempotency/idempotency.service";
import type { OrganizationContext } from "../../common/types/organization-context";
import type { KeyedRequest } from "../api-keys/api-key.guard";
import type { OrderCancelService } from "../orders/order-cancel.service";
import type { OrdersService } from "../orders/orders.service";
import type { OrgAction } from "../organizations/organization-actions";
import { roleDenial } from "../organizations/organization-policy";
import { OrdersV1Controller } from "./orders.v1.controller";
import { orderById } from "./v1-reads";

const create = jest.fn(() => Promise.resolve({ id: "order_1" }));
const updateStatus = jest.fn();
const cancel = jest.fn();
const controller = new OrdersV1Controller(
    { create, updateStatus } as unknown as OrdersService,
    { cancel } as unknown as OrderCancelService,
    {
        run: (_scope: unknown, _request: unknown, operation: () => unknown) =>
            operation(),
    } as unknown as IdempotencyService,
);

const key = (...actions: OrgAction[]): OrganizationContext => ({
    organizationId: "org_1",
    userId: "user_maker",
    role: "OWNER",
    actions: new Set(actions),
});
const req = {
    headers: {},
    method: "POST",
    path: "/v1/orders",
} as unknown as KeyedRequest;
const items = [{ productId: "prod_1", quantity: 1 }];
const body = (extra: Partial<CreateOrderBody>) =>
    ({ items, ...extra }) as CreateOrderBody;

beforeEach(() => jest.clearAllMocks());

describe("POST /v1/orders with a customer's id", () => {
    it("refuses a key that can't read customers, before anything is made", () => {
        expect(() =>
            controller.create(
                key("order:create"),
                req,
                body({ contactId: "contact_1" }),
            ),
        ).toThrow(
            expect.objectContaining({ response: roleDenial("contact:read") }),
        );
        expect(create).not.toHaveBeenCalled();
    });

    it("takes it from a key that can", async () => {
        await expect(
            controller.create(
                key("order:create", "order:read", "contact:read"),
                req,
                body({ contactId: "contact_1" }),
            ),
        ).resolves.toEqual({ id: "order_1" });
        expect(create).toHaveBeenCalledWith(
            "store_1",
            "user_maker",
            expect.objectContaining({ contactId: "contact_1" }),
        );
    });

    it("still makes an order with no customer's id on order:create alone", async () => {
        await expect(
            controller.create(key("order:create"), req, body({})),
        ).resolves.toEqual({ id: "order_1" });
        expect(create).toHaveBeenCalledTimes(1);
    });
});

describe("POST /v1/orders/:orderId/status with cancelled (DEC-326)", () => {
    const setCancelled = () =>
        controller.setStatus(
            key("order:edit", "order:refund"),
            req,
            "order_1",
            { status: "cancelled" },
        );

    it("cancels through the app's own cancel, never the plain status change", async () => {
        await setCancelled();
        expect(cancel).toHaveBeenCalledWith(
            expect.objectContaining({ organizationId: "org_1" }),
            "order_1",
            { idempotencyKey: expect.any(String) },
            { fromApi: true },
        );
        expect(updateStatus).not.toHaveBeenCalled();
    });

    it("answers an order already cancelled as it is", async () => {
        const already = { id: "order_1", status: "cancelled" };
        (orderById as jest.Mock).mockResolvedValueOnce(already);
        await expect(setCancelled()).resolves.toEqual(already);
        expect(cancel).not.toHaveBeenCalled();
    });
});
