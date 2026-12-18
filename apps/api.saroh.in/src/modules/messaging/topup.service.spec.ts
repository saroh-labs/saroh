// The messaging wallet's packs are India's (L6-2): a business whose edition
// has no wallet is shown none and sold none. Every collaborator is a double.
jest.mock("@saroh/database", () => ({
    prisma: { messagingTopup: { create: jest.fn() } },
    runInOrgContext: (_id: string, fn: () => unknown) => fn(),
}));

import type { OrganizationContext } from "../../common/types/organization-context";
import type { BillingWebhookService } from "../billing/billing-webhook.service";
import type { CheckoutService } from "../billing/checkout.service";
import type { BillingProviderFactory } from "../billing/providers/billing-provider.port";
import type { CatalogueService } from "../pricing/catalogue.service";
import { MESSAGING_ONLY_IN_INDIA, TopupService } from "./topup.service";

const live = jest.fn(() =>
    Promise.resolve({
        catalog: { messagePacks: [{ id: "pack-a", amountPaise: 1000 }] },
    }),
);
const startOneOff = jest.fn();
const topups = new TopupService(
    { live } as unknown as CatalogueService,
    { startOneOff } as unknown as CheckoutService,
    {} as BillingWebhookService,
    {} as BillingProviderFactory,
);

const owner = (edition?: OrganizationContext["edition"]) =>
    ({
        organizationId: "org_1",
        userId: "user_1",
        role: "OWNER",
        ...(edition ? { edition } : {}),
    }) as OrganizationContext;

beforeEach(() => jest.clearAllMocks());

describe("messaging packs follow the edition", () => {
    it("shows a Global business none, without reading India's catalogue", async () => {
        await expect(topups.packs(owner("GLOBAL"))).resolves.toEqual([]);
        expect(live).not.toHaveBeenCalled();
    });

    it("refuses a Global owner a pack before any order is made", async () => {
        await expect(
            topups.start(owner("GLOBAL"), "pack-a"),
        ).rejects.toMatchObject({
            status: 409,
            response: {
                message: MESSAGING_ONLY_IN_INDIA,
                details: { code: "saroh-billing-unavailable" },
            },
        });
        expect(live).not.toHaveBeenCalled();
        expect(startOneOff).not.toHaveBeenCalled();
    });

    it("shows an India business the live packs, edition set or not", async () => {
        for (const ctx of [owner("INDIA"), owner()]) {
            await expect(topups.packs(ctx)).resolves.toEqual([
                expect.objectContaining({ id: "pack-a", amountPaise: 1000 }),
            ]);
        }
        expect(live).toHaveBeenCalledWith("INDIA", expect.any(Date));
    });
});
