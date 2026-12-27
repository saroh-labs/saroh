/**
 * DEC-305 against a real Postgres: who stopped one email, on its page.
 * Newest first, named by the business's own contact with that address;
 * a reader without `contact:read` gets the count only (stops null); one
 * business never sees another's stops (under `TEST_RLS=on`, row-level
 * security itself, as the service runs in the business's context).
 *
 * Runs in the integration project (TEST_DATABASE_URL).
 */
import { prisma } from "@saroh/database";

import type { OrganizationContext } from "../../../common/types/organization-context";
import type { OrgAction } from "../../organizations/organization-actions";
import { scrambleStopsInTx, stopped } from "../email-stop";
import type { NoticeSettingsService } from "../notice-settings.service";
import type { CommsProviderFactory } from "../providers/provider.port";
import { CustomerEmailsService } from "./customer-emails.service";
import { STOPS_SHOWN } from "./sends";

let n = 0;
const uniq = (p: string) => `${p}-${process.pid}-${++n}`;

/** MEMBERSHIP listed and on: which switches show is the unit spec's. */
const notices = {
    read: () =>
        Promise.resolve({
            emailConnected: true,
            canChange: true,
            notices: [
                {
                    kind: "MEMBERSHIP",
                    says: "Membership words",
                    on: true,
                    offered: true,
                },
            ],
        }),
    moduleOn: () => Promise.resolve(true),
} as unknown as NoticeSettingsService;

const emails = new CustomerEmailsService(notices, {
    get: jest.fn(),
} as unknown as CommsProviderFactory);

async function business(name: string) {
    const org = await prisma.organization.create({
        data: { name, slug: uniq("stops") },
    });
    return org.id;
}

const as = (organizationId: string, actions?: OrgAction[]) =>
    ({
        organizationId,
        userId: "user_owner",
        role: "OWNER",
        roleKey: "OWNER",
        ...(actions ? { actions: new Set(actions) } : {}),
    }) satisfies OrganizationContext;

async function stop(
    organizationId: string,
    address: string,
    minutesAgo: number,
) {
    await prisma.emailStop.create({
        data: {
            organizationId,
            address,
            kind: "MEMBERSHIP",
            createdAt: new Date(Date.now() - minutesAgo * 60_000),
        },
    });
}

describe("who stopped an email (real database)", () => {
    it("lists this business's stops newest first, named by its own contacts", async () => {
        const a = await business("Rye & Co");
        const other = await business("Pulse Fitness");
        await stop(a, "asha@example.com", 30);
        await stop(a, "ben@example.com", 5);
        await stop(a, "chen@example.com", 60);
        await stop(other, "zed@example.com", 1);
        // Another kind is another email's.
        await prisma.emailStop.create({
            data: {
                organizationId: a,
                address: "dev@example.com",
                kind: "REFUND",
            },
        });
        const asha = await prisma.contact.create({
            data: {
                organizationId: a,
                email: "Asha@Example.com",
                firstName: "Asha",
                lastName: "Rao",
            },
        });
        // The same address at another business never names it here.
        await prisma.contact.create({
            data: {
                organizationId: other,
                email: "ben@example.com",
                firstName: "Ben",
            },
        });

        const view = await emails.stops(as(a), "MEMBERSHIP");

        expect(view.more).toBe(0);
        expect(
            view.stops?.map((s) => [s.address, s.name, s.contactId]),
        ).toEqual([
            ["ben@example.com", null, null],
            ["asha@example.com", "Asha Rao", asha.id],
            ["chen@example.com", null, null],
        ]);
    });

    it("lists the newest and counts the rest", async () => {
        const a = await business("Rye & Co");
        await prisma.emailStop.createMany({
            data: Array.from({ length: STOPS_SHOWN + 3 }, (_, i) => ({
                organizationId: a,
                address: `p${i}@example.com`,
                kind: "MEMBERSHIP",
                createdAt: new Date(Date.now() - i * 60_000),
            })),
        });

        const view = await emails.stops(as(a), "MEMBERSHIP");

        expect(view.stops).toHaveLength(STOPS_SHOWN);
        expect(view.stops?.[0]?.address).toBe("p0@example.com");
        expect(view.more).toBe(3);
    });

    it("a removed customer's stop still holds, and their address can't be read", async () => {
        const a = await business("Rye & Co");
        const other = await business("Pulse Fitness");
        await stop(a, "asha@example.com", 30);
        await stop(other, "asha@example.com", 30);

        await prisma.$transaction((tx) =>
            scrambleStopsInTx(tx, a, ["Asha@Example.com "]),
        );

        const kept = await prisma.emailStop.findMany({
            where: { organizationId: a },
        });
        expect(kept).toHaveLength(1);
        expect(kept[0].address).toMatch(/^removed:[0-9a-f]{64}$/);
        const holds = (org: string, address: string) =>
            stopped(prisma, org, address, "MEMBERSHIP");
        expect(await holds(a, "asha@example.com")).toBe(true);
        expect(await holds(a, "ben@example.com")).toBe(false);
        // Another business's own list is not this removal's to change.
        const theirs = await emails.stops(as(other), "MEMBERSHIP");
        expect(theirs.stops?.[0]?.address).toBe("asha@example.com");
        const view = await emails.stops(as(a), "MEMBERSHIP");
        expect(view.stops?.map((s) => s.address)).toEqual(["Removed customer"]);
    });

    it("without contact:read, lists no one: the page shows the count only", async () => {
        const a = await business("Rye & Co");
        await stop(a, "asha@example.com", 1);

        const view = await emails.stops(as(a, ["message:read"]), "MEMBERSHIP");

        expect(view).toEqual({ stops: null, more: 0 });
    });

    it("refuses a reader without message:read", async () => {
        const a = await business("Rye & Co");
        await expect(
            emails.stops(as(a, ["contact:read"]), "MEMBERSHIP"),
        ).rejects.toThrow();
    });
});
