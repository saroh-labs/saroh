// Emails › Recent sends and Overview: what a send says, and only the business's own.
jest.mock("@saroh/database", () => ({
    prisma: { message: { findMany: jest.fn(), findFirst: jest.fn() } },
}));

import { prisma } from "@saroh/database";

import { emailRow } from "./kinds";
import { countSends, readSends, sendReason, sendStatus } from "./sends";

const db = prisma as unknown as Record<string, Record<string, jest.Mock>>;

describe("sendStatus and sendReason", () => {
    it("reads not sent on its own, else the latest delivery", () => {
        expect(sendStatus("SUPPRESSED", null)).toBe("SUPPRESSED");
        expect(sendStatus("SENT", { status: "BOUNCED", error: null })).toBe(
            "BOUNCED",
        );
        expect(sendStatus("QUEUED", null)).toBe("QUEUED");
        expect(sendStatus("SENT", { status: "UNKNOWN", error: null })).toBe(
            "SENT",
        );
    });

    it("says why in plain words, never the provider's text", () => {
        expect(sendReason("FAILED", "Email send failed (HTTP 401)")).toMatch(
            /refused the key/,
        );
        expect(sendReason("FAILED", "Email send failed (HTTP 422)")).toMatch(
            /address or the sending domain/,
        );
        expect(
            sendReason("FAILED", "Email send failed: network error"),
        ).toMatch(/couldn't reach/);
        expect(sendReason("SUPPRESSED", null, "STOPPED")).toMatch(
            /stopped these emails/,
        );
        expect(sendReason("SUPPRESSED", null, "CONSENT_REVOKED")).toMatch(
            /turned off emails/,
        );
        expect(sendReason("SUPPRESSED", null, null)).toBeNull();
        expect(sendReason("FAILED", "anything else")).toBe(
            "Your email service didn't take it.",
        );
        expect(sendReason("BOUNCED", "bounced:permanent")).toMatch(
            /doesn't take email/,
        );
        expect(sendReason("BOUNCED", "bounced:transient")).toMatch(/this time/);
        expect(sendReason("DELIVERED", null)).toBeNull();
    });

    it("counts sends into the Overview's buckets", () => {
        expect(
            countSends(
                [
                    { status: "SENT", count: 2 },
                    { status: "DELIVERED", count: 5 },
                    { status: "BOUNCED", count: 1 },
                    { status: "COMPLAINED", count: 1 },
                    { status: "FAILED", count: 3 },
                    { status: "QUEUED", count: 4 },
                ],
                2,
            ),
        ).toEqual({ sent: 9, delivered: 5, bounced: 2, failed: 3, notSent: 2 });
    });
});

describe("readSends", () => {
    const row = emailRow("INVOICE")!;
    beforeEach(() => jest.clearAllMocks());

    it("reads this business's sends of this email, last 90 days, newest first", async () => {
        const now = new Date("2026-12-17T10:00:00Z");
        db.message.findMany.mockResolvedValue([
            {
                id: "m1",
                createdAt: now,
                toAddress: "ada@example.com",
                template: "INVOICE_REMINDER",
                status: "SENT",
                deliveries: [{ status: "DELIVERED", error: null }],
            },
        ]);
        const out = await readSends("org_1", row, null, now);
        const q = db.message.findMany.mock.calls[0][0];
        expect(q.where.organizationId).toBe("org_1");
        expect(q.where.template.in).toContain("INVOICE_SENT");
        expect(q.where.createdAt.gte).toEqual(new Date("2026-09-18T10:00:00Z"));
        expect(q.orderBy).toEqual([{ createdAt: "desc" }, { id: "desc" }]);
        expect(out).toEqual({
            sends: [
                {
                    id: "m1",
                    at: now,
                    to: "ada@example.com",
                    message: "Invoice reminder",
                    status: "DELIVERED",
                    reason: null,
                },
            ],
            next: null,
        });
    });

    it("pages on, and another business's cursor ends the list", async () => {
        db.message.findMany.mockResolvedValue(
            Array.from({ length: 11 }, (_, i) => ({
                id: `m${i}`,
                createdAt: new Date(),
                toAddress: "a@example.com",
                template: "INVOICE_SENT",
                status: "QUEUED",
                deliveries: [],
            })),
        );
        db.message.findFirst.mockResolvedValueOnce({ id: "m0" });
        const page = await readSends("org_1", row, "m0");
        expect(page.sends).toHaveLength(10);
        expect(page.next).toBe("m9");
        expect(db.message.findFirst).toHaveBeenCalledWith({
            where: { id: "m0", organizationId: "org_1" },
            select: { id: true },
        });
        db.message.findMany.mockClear();
        db.message.findFirst.mockResolvedValueOnce(null);
        expect(await readSends("org_1", row, "theirs")).toEqual({
            sends: [],
            next: null,
        });
        expect(db.message.findMany).not.toHaveBeenCalled();
    });

    it("sign-in codes write no sends", async () => {
        expect(
            await readSends("org_1", emailRow("SIGN_IN_CODE")!, null),
        ).toEqual({
            sends: [],
            next: null,
        });
        expect(db.message.findMany).not.toHaveBeenCalled();
    });
});
