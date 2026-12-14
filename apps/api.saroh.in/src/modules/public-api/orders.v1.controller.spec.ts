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
    orderStorefront: jest.fn(),
    ordersPage: jest.fn(),
}));

import type { CreateOrderBody } from "@saroh/api-contract";

import type { IdempotencyService } from "../../common/idempotency/idempotency.service";
import type { OrganizationContext } from "../../common/types/organization-context";
import type { KeyedRequest } from "../api-keys/api-key.guard";
import type { OrdersService } from "../orders/orders.service";
import type { OrgAction } from "../organizations/organization-actions";
import { roleDenial } from "../organizations/organization-policy";
import { OrdersV1Controller } from "./orders.v1.controller";

const create = jest.fn(() => Promise.resolve({ id: "order_1" }));
const controller = new OrdersV1Controller(
    { create } as unknown as OrdersService,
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
