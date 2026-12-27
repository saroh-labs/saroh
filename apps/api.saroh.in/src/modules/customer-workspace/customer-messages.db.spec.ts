/**
 * A customer's Messages tab (WA14) on a real database: the timeline merges
 * WhatsApp, the site thread and emails newest first in pages, by channel;
 * consents keep a stop the customer made themselves; and merging or
 * removing a customer moves or deletes their conversations (DEC-306).
 */
import { prisma, runInOrgContext } from "@saroh/database";

import type { OrganizationContext } from "../../common/types/organization-context";
import { CommunicationsService } from "../communications/communications.service";
import { MandatesService } from "../payments/mandates.service";
import { PaymentsService } from "../payments/payments.service";
import {
    FakeMerchantProvider,
    FakeProviderFactory,
} from "../payments/providers/fake.provider";
import {
    CustomerMessagesService,
    TIMELINE_PAGE,
} from "./customer-messages.service";
import type { MergeContactsDto } from "./merge.dto";
import { MergeService } from "./merge.service";
import { PrivacyRemovalService } from "./privacy-removal.service";

const tag = `${process.pid}-${Date.now()}`;
let seq = 0;
const next = () => `${tag}-${++seq}`;

const service = new CustomerMessagesService();
const merges = new MergeService();
const fake = new FakeMerchantProvider();
const removals = new PrivacyRemovalService(
    new MandatesService(new FakeProviderFactory(fake)),
    new PaymentsService(new FakeProviderFactory(fake)),
);
const as = <T>(ctx: OrganizationContext, fn: () => Promise<T>) =>
    runInOrgContext(ctx.organizationId, fn);

let ownerId = "";
beforeAll(async () => {
    ownerId = (
        await prisma.user.create({
            data: { email: `wa14-${tag}@example.com`, name: "Akash" },
        })
    ).id;
});
afterAll(() => prisma.$disconnect());

async function business(role = "OWNER"): Promise<OrganizationContext> {
    const org = await prisma.organization.create({
        data: { name: "Prana Yoga Studio", slug: `wa14-${next()}` },
    });
    return {
        organizationId: org.id,
        userId: ownerId,
        role,
    } as OrganizationContext;
}

async function person(ctx: OrganizationContext, phone = "+919811122334") {
    return (
        await prisma.contact.create({
            data: {
                organizationId: ctx.organizationId,
                email: `meera-${next()}@example.com`,
                firstName: "Meera",
                lastName: "Sharma",
                phone,
            },
        })
    ).id;
}

async function whatsapp(ctx: OrganizationContext, contactId: string | null) {
    const channel = await prisma.messageChannel.upsert({
        where: {
            organizationId_kind: {
                organizationId: ctx.organizationId,
                kind: "WHATSAPP",
            },
        },
        update: {},
        create: {
            organizationId: ctx.organizationId,
            kind: "WHATSAPP",
            externalId: `pn-${next()}`,
        },
    });
    return prisma.conversation.create({
        data: {
            organizationId: ctx.organizationId,
            channelId: channel.id,
            externalUserId: `wa-${next()}`,
            phone: "+919811122334",
            contactId,
        },
    });
}

const at = (min: number) => new Date(Date.UTC(2026, 11, 5, 9, min));

describe("customer timeline", () => {
    it("merges WhatsApp, the site thread and emails, newest first, each marked", async () => {
        const ctx = await business();
        const meera = await person(ctx);
        const convo = await whatsapp(ctx, meera);
        await prisma.conversationMessage.createMany({
            data: [
                {
                    organizationId: ctx.organizationId,
                    conversationId: convo.id,
                    direction: "IN",
                    kind: "TEXT",
                    body: "Can I bring a friend?",
                    status: "RECEIVED",
                    createdAt: at(30),
                },
                {
                    organizationId: ctx.organizationId,
                    conversationId: convo.id,
                    direction: "OUT",
                    kind: "TEXT",
                    body: "Of course!",
                    status: "READ",
                    authorUserId: ownerId,
                    createdAt: at(31),
                },
            ],
        });
        const thread = await prisma.customerThread.create({
            data: { organizationId: ctx.organizationId, contactId: meera },
        });
        await prisma.customerThreadMessage.create({
            data: {
                organizationId: ctx.organizationId,
                threadId: thread.id,
                author: "CUSTOMER",
                body: "Can I pause in January?",
                createdAt: at(10),
            },
        });
        const email = await prisma.message.create({
            data: {
                organizationId: ctx.organizationId,
                channel: "EMAIL",
                contactId: meera,
                toAddress: "meera@example.com",
                subject: "Invoice INV-0142",
                body: "<p>secret html</p>",
                status: "SENT",
                template: "INVOICE_SENT",
                createdAt: at(5),
            },
        });
        await prisma.delivery.create({
            data: {
                organizationId: ctx.organizationId,
                messageId: email.id,
                provider: "RESEND",
                status: "DELIVERED",
            },
        });
        // Someone else's conversation never shows.
        await whatsapp(ctx, await person(ctx, "+919800000000"));

        const page = await as(ctx, () => service.timeline(ctx, meera));
        expect(page.next).toBeNull();
        expect(
            page.items.map((i) => [i.channel, i.direction, i.status]),
        ).toEqual([
            ["WHATSAPP", "OUT", "READ"],
            ["WHATSAPP", "IN", "RECEIVED"],
            ["WEBSITE", "IN", null],
            ["EMAIL", "OUT", "DELIVERED"],
        ]);
        expect(page.items[0].author).toBe("Akash");
        expect(page.items[3]).toMatchObject({
            subject: "Invoice INV-0142",
            template: "INVOICE_SENT",
            body: null,
        });

        const onlyEmail = await as(ctx, () =>
            service.timeline(ctx, meera, { channel: "EMAIL" }),
        );
        expect(onlyEmail.items.map((i) => i.id)).toEqual([email.id]);
    });

    it("with Messages off and Emails on, still lists every email sent and its outcome", async () => {
        const ctx = await business();
        await prisma.organizationModule.createMany({
            data: [
                {
                    organizationId: ctx.organizationId,
                    moduleKey: "MESSAGES",
                    status: "DISABLED",
                },
                {
                    organizationId: ctx.organizationId,
                    moduleKey: "EMAILS",
                    status: "ENABLED",
                },
            ],
        });
        const meera = await person(ctx);
        const sent = await prisma.message.create({
            data: {
                organizationId: ctx.organizationId,
                channel: "EMAIL",
                contactId: meera,
                toAddress: "meera@example.com",
                subject: "Your booking is confirmed",
                body: "<p>html</p>",
                status: "SENT",
                template: "BOOKING_CONFIRMED",
                createdAt: at(20),
            },
        });
        await prisma.delivery.create({
            data: {
                organizationId: ctx.organizationId,
                messageId: sent.id,
                provider: "RESEND",
                status: "BOUNCED",
            },
        });
        await prisma.message.create({
            data: {
                organizationId: ctx.organizationId,
                channel: "EMAIL",
                contactId: meera,
                toAddress: "meera@example.com",
                subject: "Your pack is running low",
                body: "<p>html</p>",
                status: "SUPPRESSED",
                template: "PACK_LOW",
                createdAt: at(21),
            },
        });
        await prisma.message.create({
            data: {
                organizationId: ctx.organizationId,
                channel: "EMAIL",
                contactId: meera,
                toAddress: "meera@example.com",
                subject: "Invoice INV-0007",
                body: "<p>html</p>",
                status: "QUEUED",
                template: "INVOICE_SENT",
                createdAt: at(22),
            },
        });

        const page = await as(ctx, () => service.timeline(ctx, meera));
        expect(
            page.items.map((i) => [i.channel, i.subject, i.status, i.body]),
        ).toEqual([
            ["EMAIL", "Invoice INV-0007", "QUEUED", null],
            ["EMAIL", "Your pack is running low", "SUPPRESSED", null],
            ["EMAIL", "Your booking is confirmed", "BOUNCED", null],
        ]);
    });

    it("pages by (time, id) without gaps or repeats", async () => {
        const ctx = await business();
        const meera = await person(ctx);
        const convo = await whatsapp(ctx, meera);
        const total = TIMELINE_PAGE + 5;
        await prisma.conversationMessage.createMany({
            data: Array.from({ length: total }, (_, i) => ({
                organizationId: ctx.organizationId,
                conversationId: convo.id,
                direction: "IN" as const,
                kind: "TEXT" as const,
                body: `m${i}`,
                status: "RECEIVED" as const,
                // Pairs share a time: the id breaks the tie.
                createdAt: at(Math.floor(i / 2)),
            })),
        });
        const first = await as(ctx, () => service.timeline(ctx, meera));
        expect(first.items).toHaveLength(TIMELINE_PAGE);
        expect(first.next).not.toBeNull();
        const second = await as(ctx, () =>
            service.timeline(ctx, meera, { before: first.next! }),
        );
        expect(second.next).toBeNull();
        const ids = [...first.items, ...second.items].map((i) => i.id);
        expect(new Set(ids).size).toBe(total);
        await expect(
            as(ctx, () => service.timeline(ctx, meera, { before: "nope" })),
        ).rejects.toMatchObject({ status: 400 });
    });

    it("refuses another business's customer and a role without message:read", async () => {
        const ctx = await business();
        const other = await business();
        const meera = await person(other);
        await expect(
            as(ctx, () => service.timeline(ctx, meera)),
        ).rejects.toMatchObject({ status: 404 });
        const reader = {
            ...ctx,
            actions: new Set(["contact:read"]),
        } as OrganizationContext;
        await expect(
            as(ctx, () => service.timeline(reader, meera)),
        ).rejects.toMatchObject({ status: 403 });
    });
});

describe("customer consents", () => {
    it("reads each channel and the email kinds they stopped", async () => {
        const ctx = await business();
        const meera = await person(ctx);
        const address = (
            await prisma.contact.findUniqueOrThrow({ where: { id: meera } })
        ).email;
        await prisma.emailStop.create({
            data: {
                organizationId: ctx.organizationId,
                address,
                kind: "MEMBERSHIP",
            },
        });
        const read = await as(ctx, () => service.consents(ctx, meera));
        expect(read.channels).toEqual({
            EMAIL: null,
            EMAIL_MARKETING: null,
            WHATSAPP: null,
            WHATSAPP_MARKETING: null,
        });
        expect(read.emailStops).toEqual([
            expect.objectContaining({
                kind: "MEMBERSHIP",
                emails: "membership emails",
            }),
        ]);
        expect(read.canChange).toBe(true);
    });

    it("records the team's yes and no, but never undoes the customer's own stop", async () => {
        const ctx = await business();
        const meera = await person(ctx);
        const yes = await as(ctx, () =>
            service.setConsent(ctx, meera, {
                channel: "WHATSAPP",
                status: "GRANTED",
            }),
        );
        expect(yes.channels.WHATSAPP).toMatchObject({
            status: "GRANTED",
            source: "team",
            theirs: false,
        });
        // Meta's Stop on offers.
        await prisma.consent.create({
            data: {
                organizationId: ctx.organizationId,
                contactId: meera,
                channel: "WHATSAPP_MARKETING",
                status: "REVOKED",
                source: "whatsapp_user_preferences",
            },
        });
        await expect(
            as(ctx, () =>
                service.setConsent(ctx, meera, {
                    channel: "WHATSAPP_MARKETING",
                    status: "GRANTED",
                }),
            ),
        ).rejects.toMatchObject({ status: 409 });
        const after = await as(ctx, () => service.consents(ctx, meera));
        expect(after.channels.WHATSAPP_MARKETING).toMatchObject({
            status: "REVOKED",
            theirs: true,
        });
        // The team's own no can be turned back.
        await as(ctx, () =>
            service.setConsent(ctx, meera, {
                channel: "EMAIL",
                status: "REVOKED",
            }),
        );
        const back = await as(ctx, () =>
            service.setConsent(ctx, meera, {
                channel: "EMAIL",
                status: "GRANTED",
            }),
        );
        expect(back.channels.EMAIL?.status).toBe("GRANTED");
    });

    it("stops offers alone, and a stop of everything still stops offers", async () => {
        const ctx = await business();
        const meera = await person(ctx);
        const set = (channel: string, status: string) =>
            as(ctx, () => service.setConsent(ctx, meera, { channel, status }));

        const noOffers = await set("EMAIL_MARKETING", "REVOKED");
        expect(noOffers.channels.EMAIL_MARKETING?.status).toBe("REVOKED");
        // Receipts, invoices and reminders read this one: untouched.
        expect(noOffers.channels.EMAIL).toBeNull();

        await set("EMAIL_MARKETING", "GRANTED");
        const nothing = await set("EMAIL", "REVOKED");
        expect(nothing.channels.EMAIL_MARKETING?.status).toBe("REVOKED");
    });

    it("turning all email back on doesn't turn offers on for someone who opted out before the split", async () => {
        const ctx = await business();
        const meera = await person(ctx);
        await prisma.consent.create({
            data: {
                organizationId: ctx.organizationId,
                contactId: meera,
                channel: "EMAIL",
                status: "REVOKED",
                source: "asked to stop",
            },
        });
        const before = await as(ctx, () => service.consents(ctx, meera));
        expect(before.channels.EMAIL?.status).toBe("REVOKED");
        expect(before.channels.EMAIL_MARKETING?.status).toBe("REVOKED");

        const on = await as(ctx, () =>
            service.setConsent(ctx, meera, {
                channel: "EMAIL",
                status: "GRANTED",
            }),
        );
        expect(on.channels.EMAIL?.status).toBe("GRANTED");
        expect(on.channels.EMAIL_MARKETING?.status).toBe("REVOKED");
    });

    it("a bounce is the address's, so the team may turn email back on", async () => {
        const ctx = await business();
        const meera = await person(ctx);
        await prisma.consent.create({
            data: {
                organizationId: ctx.organizationId,
                contactId: meera,
                channel: "EMAIL",
                status: "REVOKED",
                source: "email-bounce",
            },
        });
        const stopped = await as(ctx, () => service.consents(ctx, meera));
        expect(stopped.channels.EMAIL?.theirs).toBe(false);
        const on = await as(ctx, () =>
            service.setConsent(ctx, meera, {
                channel: "EMAIL",
                status: "GRANTED",
            }),
        );
        // Not a yes to anything: the stop is lifted, nothing is recorded.
        expect(on.channels.EMAIL).toBeNull();
        expect(on.channels.EMAIL_MARKETING).toBeNull();
    });

    it("the lead page follows the same rules: their own stop stays, a bounce only clears, offers stay stopped", async () => {
        const ctx = await business();
        const comms = new CommunicationsService();
        const stoppedBy = async (source: string) => {
            const contactId = await person(ctx);
            await prisma.consent.create({
                data: {
                    organizationId: ctx.organizationId,
                    contactId,
                    channel: "EMAIL",
                    status: "REVOKED",
                    source,
                },
            });
            return contactId;
        };
        const grant = (contactId: string) =>
            as(ctx, () =>
                comms.setConsent(ctx, {
                    contactId,
                    channel: "EMAIL",
                    status: "GRANTED",
                    source: "crm-ui",
                }),
            );
        const read = async (contactId: string) =>
            (await as(ctx, () => service.consents(ctx, contactId))).channels;

        for (const source of ["site-account", "email-complaint"]) {
            const theirs = await stoppedBy(source);
            await expect(grant(theirs)).rejects.toMatchObject({ status: 409 });
            expect((await read(theirs)).EMAIL).toMatchObject({
                status: "REVOKED",
                source,
            });
            expect(
                await as(ctx, () => comms.listConsents(ctx, theirs)),
            ).toMatchObject([{ channel: "EMAIL", theirs: true }]);
        }

        const bounced = await stoppedBy("email-bounce");
        await grant(bounced);
        expect(await read(bounced)).toMatchObject({
            EMAIL: null,
            EMAIL_MARKETING: null,
        });

        const ours = await stoppedBy("crm-ui");
        expect(
            await as(ctx, () => comms.listConsents(ctx, ours)),
        ).toMatchObject([{ theirs: false }]);
        await grant(ours);
        const after = await read(ours);
        expect(after.EMAIL?.status).toBe("GRANTED");
        expect(after.EMAIL_MARKETING?.status).toBe("REVOKED");
    });

    it("refuses an unknown channel and a role without consent:write", async () => {
        const ctx = await business();
        const meera = await person(ctx);
        await expect(
            as(ctx, () =>
                service.setConsent(ctx, meera, {
                    channel: "SMS",
                    status: "GRANTED",
                }),
            ),
        ).rejects.toMatchObject({ status: 400 });
        const reader = {
            ...ctx,
            actions: new Set(["consent:read"]),
        } as OrganizationContext;
        await expect(
            as(ctx, () =>
                service.setConsent(reader, meera, {
                    channel: "EMAIL",
                    status: "REVOKED",
                }),
            ),
        ).rejects.toMatchObject({ status: 403 });
        expect(
            (await as(ctx, () => service.consents(reader, meera))).canChange,
        ).toBe(false);
    });
});

describe("conversations follow the customer", () => {
    it("a merge moves their conversations to the one kept", async () => {
        const ctx = await business();
        const kept = await person(ctx, "+919811100001");
        const gone = await person(ctx, "+919811100002");
        const convo = await whatsapp(ctx, gone);
        await as(ctx, () =>
            merges.merge(ctx, kept, gone, {
                survivorId: kept,
            } as MergeContactsDto),
        );
        const moved = await prisma.conversation.findUniqueOrThrow({
            where: { id: convo.id },
        });
        expect(moved.contactId).toBe(kept);
    });

    it("removing their details deletes their conversations", async () => {
        const ctx = await business();
        const meera = await person(ctx);
        const convo = await whatsapp(ctx, meera);
        await as(ctx, () => removals.remove(ctx, meera));
        expect(
            await prisma.conversation.findUnique({ where: { id: convo.id } }),
        ).toBeNull();
    });
});
