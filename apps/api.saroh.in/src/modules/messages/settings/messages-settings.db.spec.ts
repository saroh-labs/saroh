/**
 * Messages › Settings (DEC-306, U4) against a real Postgres: a quick
 * reply's shortcut is one per business; the team settings read their
 * defaults, save whole and refuse an away message with no words; the
 * opt-in link needs a connected number; and a site's "Send me updates on
 * WhatsApp" tick becomes the contact's WhatsApp consent only while the
 * business has WhatsApp connected. Under `TEST_RLS=on`, row-level security
 * keeps one business's quick replies from another.
 *
 * Runs in the integration project (TEST_DATABASE_URL).
 */
import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    NotFoundException,
} from "@nestjs/common";
import { prisma, runInOrgContext } from "@saroh/database";

import { isRlsTestMode } from "../../../../test/rls-mode";
import type { OrganizationContext } from "../../../common/types/organization-context";
import type { OrgAction } from "../../organizations/organization-policy";
import { recordWhatsappOptIn, whatsappConnected } from "../opt-in-consent";
import {
    MessagesSettingsService,
    OPT_IN_TEXT,
} from "./messages-settings.service";

let n = 0;
const uniq = (p: string) => `${p}-${process.pid}-${++n}`;

const service = new MessagesSettingsService();

async function business(name = "Prana Yoga") {
    const org = await prisma.organization.create({
        data: { name, slug: uniq("msg-settings") },
    });
    return org.id;
}

/** The owner, or "MEMBER": a role that may read messages and nothing more. */
const as = (
    organizationId: string,
    role: "OWNER" | "MEMBER" = "OWNER",
): OrganizationContext => ({
    organizationId,
    userId: `user-${organizationId}`,
    role,
    ...(role === "MEMBER"
        ? { actions: new Set<OrgAction>(["message:read"]) }
        : {}),
});

async function connect(
    organizationId: string,
    status: "CONNECTED" | "ATTENTION" | "DISCONNECTED" = "CONNECTED",
) {
    await prisma.messageChannel.create({
        data: {
            organizationId,
            kind: "WHATSAPP",
            externalId: uniq("pnid"),
            address: "+1 555 010 0000",
            status,
        },
    });
}

async function contact(organizationId: string) {
    const c = await prisma.contact.create({
        data: { organizationId, email: `${uniq("meera")}@example.com` },
    });
    return c.id;
}

describe("quick replies", () => {
    it("a shortcut is one per business, whatever its case", async () => {
        const a = await business();
        const b = await business("Pulse Fitness");
        const made = await service.createQuickReply(as(a), {
            shortcut: "trial",
            body: "Your first class is free!",
        });
        expect(made).toMatchObject({ shortcut: "trial" });

        await expect(
            service.createQuickReply(as(a), {
                shortcut: "trial",
                body: "Again",
            }),
        ).rejects.toBeInstanceOf(ConflictException);
        // Another business may use the same one.
        await expect(
            service.createQuickReply(as(b), { shortcut: "trial", body: "Hi" }),
        ).resolves.toMatchObject({ shortcut: "trial" });

        const other = await service.createQuickReply(as(a), {
            shortcut: "hours",
            body: "We open at 6 am.",
        });
        await expect(
            service.updateQuickReply(as(a), other.id, { shortcut: "trial" }),
        ).rejects.toBeInstanceOf(ConflictException);
        await expect(
            service.updateQuickReply(as(a), other.id, {
                body: "We open at 7.",
            }),
        ).resolves.toMatchObject({ shortcut: "hours", body: "We open at 7." });

        const list = await service.listQuickReplies(as(a));
        expect(list.replies.map((r) => r.shortcut)).toEqual(["hours", "trial"]);
        expect(list.canChange).toBe(true);
    });

    it("another business's reply is not there, and a Member only reads", async () => {
        const a = await business();
        const b = await business("Pulse Fitness");
        const theirs = await service.createQuickReply(as(b), {
            shortcut: "price",
            body: "₹500 a class",
        });
        await expect(
            service.updateQuickReply(as(a), theirs.id, { body: "Mine now" }),
        ).rejects.toBeInstanceOf(NotFoundException);
        await expect(
            service.deleteQuickReply(as(a), theirs.id),
        ).rejects.toBeInstanceOf(NotFoundException);
        expect(
            await prisma.quickReply.count({ where: { id: theirs.id } }),
        ).toBe(1);

        await expect(
            service.createQuickReply(as(a, "MEMBER"), {
                shortcut: "hi",
                body: "Hello",
            }),
        ).rejects.toBeInstanceOf(ForbiddenException);
        const read = await service.listQuickReplies(as(a, "MEMBER"));
        expect(read.canChange).toBe(false);

        await service.deleteQuickReply(as(b), theirs.id);
        expect(
            await prisma.quickReply.count({ where: { id: theirs.id } }),
        ).toBe(0);
    });

    (isRlsTestMode() ? it : it.skip)(
        "under row-level security, a business sees only its own",
        async () => {
            const a = await business();
            const b = await business("Pulse Fitness");
            await service.createQuickReply(as(a), { shortcut: "a", body: "A" });
            await service.createQuickReply(as(b), { shortcut: "b", body: "B" });
            const seen = await runInOrgContext(a, () =>
                prisma.quickReply.findMany({
                    where: { organizationId: { in: [a, b] } },
                    select: { organizationId: true },
                }),
            );
            expect(seen).toEqual([{ organizationId: a }]);
        },
    );
});

describe("team settings", () => {
    it("read their defaults, save whole, and need words to send away", async () => {
        const a = await business();
        await expect(service.settings(as(a))).resolves.toEqual({
            assignMode: "NONE",
            alertAfterMinutes: 10,
            awayOn: false,
            awayMessage: null,
            people: [],
            canChange: true,
        });

        await expect(
            service.saveSettings(as(a), {
                assignMode: "STICKY",
                alertAfterMinutes: 10,
                awayOn: true,
                awayMessage: null,
            }),
        ).rejects.toBeInstanceOf(BadRequestException);

        await service.saveSettings(as(a), {
            assignMode: "STICKY",
            alertAfterMinutes: null,
            awayOn: true,
            awayMessage: "We're closed now; we reply at 6 am.",
        });
        await expect(service.settings(as(a, "MEMBER"))).resolves.toEqual({
            assignMode: "STICKY",
            alertAfterMinutes: null,
            awayOn: true,
            awayMessage: "We're closed now; we reply at 6 am.",
            people: [],
            canChange: false,
        });

        // Who is left out of new chats is kept, once each; left out of a
        // save, it stays as it was (U10).
        await service.saveSettings(as(a), {
            assignMode: "ROTATION",
            alertAfterMinutes: 10,
            awayOn: false,
            notInRotation: ["user_x", "user_x"],
        });
        await service.saveSettings(as(a), {
            assignMode: "ROTATION",
            alertAfterMinutes: 10,
            awayOn: false,
        });
        expect(
            (
                await runInOrgContext(a, () =>
                    prisma.messagesSettings.findUniqueOrThrow({
                        where: { organizationId: a },
                    }),
                )
            ).notInRotation,
        ).toEqual(["user_x"]);

        await expect(
            service.saveSettings(as(a, "MEMBER"), {
                assignMode: "NONE",
                alertAfterMinutes: 5,
                awayOn: false,
            }),
        ).rejects.toBeInstanceOf(ForbiddenException);
    });
});

describe("the opt-in link", () => {
    it("needs a connected number, and opens a chat with the words typed", async () => {
        const a = await business();
        await expect(service.optIn(as(a))).resolves.toMatchObject({
            connected: false,
            link: null,
        });
        await connect(a);
        await expect(service.optIn(as(a))).resolves.toEqual({
            connected: true,
            number: "+1 555 010 0000",
            link: `https://wa.me/15550100000?text=${encodeURIComponent(OPT_IN_TEXT)}`,
            text: OPT_IN_TEXT,
        });
    });
});

describe("a site's WhatsApp tick", () => {
    it("is kept as the contact's consent only while WhatsApp is connected", async () => {
        const off = await business();
        const offContact = await contact(off);
        expect(await whatsappConnected(off)).toBe(false);
        await expect(
            recordWhatsappOptIn(
                { organizationId: off, contactId: offContact },
                "site:booking",
            ),
        ).resolves.toBe(false);
        expect(
            await prisma.consent.count({ where: { contactId: offContact } }),
        ).toBe(0);

        const on = await business("Pulse Fitness");
        await connect(on);
        const onContact = await contact(on);
        // Said stop before.
        await prisma.consent.create({
            data: {
                organizationId: on,
                contactId: onContact,
                channel: "WHATSAPP",
                status: "REVOKED",
                source: "staff",
            },
        });
        expect(await whatsappConnected(on)).toBe(true);
        const tick = () =>
            recordWhatsappOptIn(
                { organizationId: on, contactId: onContact },
                "site:booking",
            );
        // On a phone nobody proved, the stop stands (release review).
        await expect(tick()).resolves.toBe(false);
        await expect(
            prisma.consent.findFirst({ where: { contactId: onContact } }),
        ).resolves.toMatchObject({ status: "REVOKED", source: "staff" });
        // On their own proven phone, a fresh tick is a fresh yes.
        await prisma.contact.update({
            where: { id: onContact },
            data: { phoneTrusted: true },
        });
        await expect(
            recordWhatsappOptIn(
                { organizationId: on, contactId: onContact },
                "site:checkout",
            ),
        ).resolves.toBe(true);
        await expect(
            prisma.consent.findMany({
                where: { contactId: onContact },
                select: { channel: true, status: true, source: true },
            }),
        ).resolves.toEqual([
            { channel: "WHATSAPP", status: "GRANTED", source: "site:checkout" },
        ]);
    });

    it("a disconnected number takes no ticks", async () => {
        const a = await business();
        await connect(a, "DISCONNECTED");
        expect(await whatsappConnected(a)).toBe(false);
        const c = await contact(a);
        await expect(
            recordWhatsappOptIn(
                { organizationId: a, contactId: c },
                "site:booking",
            ),
        ).resolves.toBe(false);
    });
});
