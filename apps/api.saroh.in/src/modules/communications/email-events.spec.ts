// Emails › Recent sends: a business's Resend delivery reports.
jest.mock("@saroh/database", () => ({
    prisma: {
        delivery: { findFirst: jest.fn(), updateMany: jest.fn() },
        contact: { count: jest.fn() },
        consent: {
            upsert: jest.fn(),
            updateMany: jest.fn(),
            createMany: jest.fn(),
        },
    },
}));
jest.mock("./message-send.handler", () => ({
    openCommsCredentials: jest.fn(),
}));
jest.mock("../payments/webhook-setup", () => ({
    apiBase: () => "https://api.example.com",
}));

import { createHmac } from "node:crypto";

import { prisma } from "@saroh/database";

import {
    applyEmailEvent,
    emailEventsUrl,
    eventOutcome,
    isWebhookSecret,
    svixVerified,
} from "./email-events";
import { EmailEventsController } from "./email-events.controller";

const db = prisma as unknown as Record<string, Record<string, jest.Mock>>;

const KEY = Buffer.from("a-test-signing-key-of-some-length");
const SECRET = `whsec_${KEY.toString("base64")}`;
const NOW = 1_800_000_000_000;
const body = Buffer.from(JSON.stringify({ type: "email.delivered" }));

function signed(id: string, ts: number, b: Buffer, key = KEY) {
    const sig = createHmac("sha256", key)
        .update(`${id}.${ts}.`)
        .update(b)
        .digest("base64");
    return { id, timestamp: String(ts), signature: `v1,${sig}` };
}

describe("svixVerified", () => {
    it("takes Resend's signature over id.timestamp.body", () => {
        expect(
            svixVerified(SECRET, signed("msg_1", NOW / 1000, body), body, NOW),
        ).toBe(true);
    });

    it("takes any of several signatures (a secret being rotated)", () => {
        const good = signed("msg_1", NOW / 1000, body);
        const both = { ...good, signature: `v1,AAAA ${good.signature}` };
        expect(svixVerified(SECRET, both, body, NOW)).toBe(true);
    });

    it("refuses another key, a changed body and missing headers", () => {
        const other = signed(
            "msg_1",
            NOW / 1000,
            body,
            Buffer.from("another-key"),
        );
        expect(svixVerified(SECRET, other, body, NOW)).toBe(false);
        const h = signed("msg_1", NOW / 1000, body);
        expect(svixVerified(SECRET, h, Buffer.from("{}"), NOW)).toBe(false);
        expect(
            svixVerified(SECRET, { ...h, signature: undefined }, body, NOW),
        ).toBe(false);
        expect(svixVerified(SECRET, { ...h, id: "msg_2" }, body, NOW)).toBe(
            false,
        );
    });

    it("refuses a replay: older or newer than five minutes", () => {
        const old = signed("msg_1", NOW / 1000 - 301, body);
        expect(svixVerified(SECRET, old, body, NOW)).toBe(false);
        const ahead = signed("msg_1", NOW / 1000 + 301, body);
        expect(svixVerified(SECRET, ahead, body, NOW)).toBe(false);
        const near = signed("msg_1", NOW / 1000 - 299, body);
        expect(svixVerified(SECRET, near, body, NOW)).toBe(true);
    });
});

describe("the secret and the address", () => {
    it("knows a Resend signing secret", () => {
        expect(isWebhookSecret(SECRET)).toBe(true);
        expect(isWebhookSecret("re_123456789")).toBe(false);
        expect(isWebhookSecret("whsec_short")).toBe(false);
    });

    it("names the business in the URL to paste", () => {
        expect(emailEventsUrl("org_1")).toBe(
            "https://api.example.com/public/webhooks/email/resend/org_1",
        );
    });
});

describe("eventOutcome", () => {
    it("maps Resend's events to a delivery's state", () => {
        expect(eventOutcome({ type: "email.delivered" })?.status).toBe(
            "DELIVERED",
        );
        expect(eventOutcome({ type: "email.delivery_delayed" })?.status).toBe(
            "DELAYED",
        );
        expect(eventOutcome({ type: "email.complained" })).toMatchObject({
            status: "COMPLAINED",
            stop: "email-complaint",
        });
        expect(
            eventOutcome({
                type: "email.bounced",
                data: { bounce: { type: "Permanent" } },
            }),
        ).toMatchObject({
            status: "BOUNCED",
            error: "bounced:permanent",
            stop: "email-bounce",
        });
        expect(
            eventOutcome({
                type: "email.bounced",
                data: { bounce: { type: "Transient" } },
            }),
        ).toMatchObject({
            status: "BOUNCED",
            error: "bounced:transient",
            stop: null,
        });
        // Resend couldn't tell: not proof the address is dead.
        for (const type of ["Undetermined", undefined]) {
            expect(
                eventOutcome({
                    type: "email.bounced",
                    data: { bounce: { type } },
                }),
            ).toMatchObject({ status: "BOUNCED", stop: null });
        }
        expect(eventOutcome({ type: "email.opened" })).toBeNull();
    });
});

describe("applyEmailEvent", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        db.delivery.updateMany.mockResolvedValue({ count: 1 });
    });

    it("moves the business's own send forward only", async () => {
        db.delivery.findFirst.mockResolvedValue({
            id: "d1",
            message: { contactId: null },
        });
        await applyEmailEvent("org_1", {
            type: "email.delivered",
            data: { email_id: "re_1" },
        });
        expect(db.delivery.findFirst).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    organizationId: "org_1",
                    providerMessageId: "re_1",
                    provider: "RESEND",
                },
            }),
        );
        const call = db.delivery.updateMany.mock.calls[0][0];
        expect(call.where).toMatchObject({ id: "d1", organizationId: "org_1" });
        expect(call.where.status.in.sort()).toEqual([
            "DELAYED",
            "QUEUED",
            "SENT",
        ]);
        expect(db.consent.upsert).not.toHaveBeenCalled();
    });

    const bounce = {
        type: "email.bounced",
        data: { email_id: "re_1", bounce: { type: "Permanent" } },
    };

    it("on a hard bounce stops emailing that address, never over their own stop", async () => {
        db.delivery.findFirst.mockResolvedValue({
            id: "d1",
            message: { contactId: "c1", toAddress: "typo@example.com" },
        });
        db.contact.count.mockResolvedValue(1);
        await applyEmailEvent("org_1", bounce);
        expect(db.contact.count.mock.calls[0][0].where).toMatchObject({
            id: "c1",
            organizationId: "org_1",
        });
        const stop = { status: "REVOKED", source: "email-bounce" };
        // An answer already "no" keeps who said it.
        expect(db.consent.updateMany).toHaveBeenCalledWith({
            where: {
                organizationId: "org_1",
                contactId: "c1",
                channel: "EMAIL",
                status: { not: "REVOKED" },
            },
            data: stop,
        });
        expect(db.consent.createMany).toHaveBeenCalledWith({
            data: [
                {
                    organizationId: "org_1",
                    contactId: "c1",
                    channel: "EMAIL",
                    ...stop,
                },
            ],
            skipDuplicates: true,
        });
        expect(db.consent.upsert).not.toHaveBeenCalled();
    });

    it("a late bounce from an address since corrected stops nothing", async () => {
        db.delivery.findFirst.mockResolvedValue({
            id: "d1",
            message: { contactId: "c1", toAddress: "typo@example.com" },
        });
        db.contact.count.mockResolvedValue(0);
        await applyEmailEvent("org_1", bounce);
        expect(db.consent.updateMany).not.toHaveBeenCalled();
        expect(db.consent.createMany).not.toHaveBeenCalled();
    });

    it("a complaint is the customer's own stop", async () => {
        db.delivery.findFirst.mockResolvedValue({
            id: "d1",
            message: { contactId: "c1", toAddress: "a@example.com" },
        });
        await applyEmailEvent("org_1", {
            type: "email.complained",
            data: { email_id: "re_1" },
        });
        expect(db.consent.upsert).toHaveBeenCalledWith(
            expect.objectContaining({
                update: { status: "REVOKED", source: "email-complaint" },
            }),
        );
    });

    it("ignores an id it doesn't know and an event it doesn't use", async () => {
        db.delivery.findFirst.mockResolvedValue(null);
        await applyEmailEvent("org_1", {
            type: "email.bounced",
            data: { email_id: "re_x" },
        });
        await applyEmailEvent("org_1", {
            type: "email.clicked",
            data: { email_id: "re_1" },
        });
        expect(db.delivery.updateMany).not.toHaveBeenCalled();
    });
});

describe("the webhook's limit", () => {
    it("answers 429 past an address's limit, before any read", async () => {
        const controller = new EmailEventsController();
        jest.spyOn(controller["perCaller"], "take").mockResolvedValue(false);
        await expect(
            controller.resend("org1", "id", "0", "sig", {
                rawBody: Buffer.from("{}"),
            } as never),
        ).rejects.toMatchObject({ status: 429 });
    });
});
