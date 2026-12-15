// A key that may make bookings names an existing customer only if it may
// also read customers, as an order's key does. The services are doubles.
jest.mock("../../common/guards/better-auth.guard", () => ({
    BetterAuthGuard: class BetterAuthGuard {},
}));
jest.mock("@saroh/auth", () => ({ isTrustedOrigin: () => false }));
jest.mock("./v1-reads", () => ({
    // The stored customer the booking's email matched.
    bookingById: jest.fn(() =>
        Promise.resolve({
            id: "booking_1",
            contactId: "contact_1",
            booker: {
                name: "Stored Name",
                email: "asha@example.com",
                phone: "+919999900001",
            },
        }),
    ),
    bookingsPage: jest.fn(),
    bookingView: jest.fn((row: unknown) => row),
}));

import type { CreateBookingBody } from "@saroh/api-contract";

import type { IdempotencyService } from "../../common/idempotency/idempotency.service";
import type { OrganizationContext } from "../../common/types/organization-context";
import type { KeyedRequest } from "../api-keys/api-key.guard";
import type { BookingsService } from "../bookings/bookings.service";
import type { OrgAction } from "../organizations/organization-actions";
import { roleDenial } from "../organizations/organization-policy";
import { BookingsV1Controller } from "./bookings.v1.controller";

const bookByHand = jest.fn(() => Promise.resolve({ id: "booking_1" }));
const controller = new BookingsV1Controller(
    { bookByHand } as unknown as BookingsService,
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
    path: "/v1/bookings",
} as unknown as KeyedRequest;
const body = (extra: Partial<CreateBookingBody>) =>
    ({ serviceId: "service_1", ...extra }) as CreateBookingBody;

beforeEach(() => jest.clearAllMocks());

describe("POST /v1/bookings with a customer's id", () => {
    it("refuses a key that can't read customers, before anything is made", () => {
        expect(() =>
            controller.create(
                key("booking:write"),
                req,
                body({ contactId: "contact_1" }),
            ),
        ).toThrow(
            expect.objectContaining({ response: roleDenial("contact:read") }),
        );
        expect(bookByHand).not.toHaveBeenCalled();
    });

    it("asks nothing more of a booking that names no customer", () => {
        expect(() =>
            controller.create(key("booking:write"), req, body({})),
        ).not.toThrow(
            expect.objectContaining({ response: roleDenial("contact:read") }),
        );
    });
});

describe("POST /v1/bookings by email", () => {
    it("gives a key that can't read customers back only what it sent", async () => {
        const made = await controller.create(
            key("booking:write"),
            req,
            body({ bookerEmail: "asha@example.com" }),
        );
        expect(made).toMatchObject({
            contactId: null,
            booker: { name: null, email: "asha@example.com", phone: null },
        });
    });

    it("gives a key that can read customers the stored customer", async () => {
        const made = await controller.create(
            key("booking:write", "contact:read"),
            req,
            body({ bookerEmail: "asha@example.com" }),
        );
        expect(made).toMatchObject({
            contactId: "contact_1",
            booker: { name: "Stored Name", phone: "+919999900001" },
        });
    });
});
