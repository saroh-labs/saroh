import { Logger, type RawBodyRequest } from "@nestjs/common";
import { prisma } from "@saroh/database";
import type { Request } from "express";

import {
    envelope,
    inboundText,
    messagesChange,
    signed,
    statusOf,
    TEST_APP_SECRET,
    userChangedUserId,
    userPreference,
} from "../../../../test/fixtures/meta/whatsapp";
import { env } from "../../../env";
import { inReplyWindow, numberHash } from "../../messaging/messaging-records";
import { MetaWebhookController } from "../../messaging/meta-webhook.controller";
import { WalletService } from "../../messaging/wallet.service";
import { WhatsappSignInHealth } from "../../messaging/whatsapp-signin-health";
import { MessagesWebhookApplyHandler } from "./apply.handler";
import { MESSAGES_WEBHOOK_TYPE } from "./inbox";
import { INBOX_KEEP_MS, InboxRetentionJob } from "./inbox-retention.job";

/** DEC-306 U1: a business's WhatsApp webhook, from Meta's POST to the conversation. */

let n = 0;
const uniq = (p: string) => `${p}${process.pid}${++n}`;
const digits = () =>
    `1555${String(Date.now() % 1e6).padStart(6, "0")}${++n % 10}`;

const templateEvent = jest.fn().mockResolvedValue(undefined);
const health = new WhatsappSignInHealth();
health.templateEvent = templateEvent;
const controller = new MetaWebhookController(new WalletService(), health);
const apply = new MessagesWebhookApplyHandler();
const before = {
    secret: env.META_APP_SECRET,
    ours: env.META_WA_PHONE_NUMBER_ID,
};

beforeAll(() => {
    env.META_APP_SECRET = TEST_APP_SECRET;
    delete env.META_WA_PHONE_NUMBER_ID;
});
afterAll(async () => {
    env.META_APP_SECRET = before.secret;
    if (before.ours === undefined) delete env.META_WA_PHONE_NUMBER_ID;
    else env.META_WA_PHONE_NUMBER_ID = before.ours;
    await prisma.$disconnect();
});
let warn: jest.SpyInstance;
beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, "warn").mockImplementation(() => {});
    templateEvent.mockClear();
});
afterEach(() => warn.mockRestore());

function post(body: unknown) {
    const { rawBody, signature } = signed(body);
    return controller.handle(signature, { rawBody } as RawBodyRequest<Request>);
}

/** A business with a connected WhatsApp number. */
async function business(status: "CONNECTED" | "DISCONNECTED" = "CONNECTED") {
    const org = await prisma.organization.create({
        data: { name: "Kavi Dental", slug: uniq("wa-") },
    });
    const numberId = uniq("pn");
    const accountId = uniq("waba");
    const channel = await prisma.messageChannel.create({
        data: {
            organizationId: org.id,
            kind: "WHATSAPP",
            externalId: numberId,
            accountId,
            status,
        },
    });
    return { orgId: org.id, channelId: channel.id, numberId, accountId };
}

/** Run every waiting `messages.webhook` job of the business; returns their errors. */
async function drain(orgId: string): Promise<unknown[]> {
    const jobs = await prisma.job.findMany({
        where: {
            organizationId: orgId,
            type: MESSAGES_WEBHOOK_TYPE,
            status: "PENDING",
        },
        orderBy: { createdAt: "asc" },
    });
    const errors: unknown[] = [];
    for (const job of jobs) {
        try {
            await apply.handle(job);
            await prisma.job.update({
                where: { id: job.id },
                data: { status: "DONE" },
            });
        } catch (error) {
            errors.push(error);
        }
    }
    return errors;
}

const conversations = (channelId: string) =>
    prisma.conversation.findMany({
        where: { channelId },
        include: { messages: { orderBy: { createdAt: "asc" } } },
    });

describe("routing after the signature", () => {
    it("stores a business's change with its job and opens no Saroh window, even with no Saroh number set", async () => {
        const b = await business();
        const waId = digits();
        await expect(
            post(
                messagesChange(
                    b.numberId,
                    inboundText({
                        wamid: `wamid.${uniq("a")}`,
                        body: "Hi",
                        waId,
                    }),
                ),
            ),
        ).resolves.toEqual({ ok: true });
        const rows = await prisma.messagingWebhookInbox.findMany({
            where: { channelId: b.channelId },
        });
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({
            field: "messages",
            source: "whatsapp_business_account",
            status: "PENDING",
        });
        expect(
            await prisma.job.count({
                where: { organizationId: b.orgId, type: MESSAGES_WEBHOOK_TYPE },
            }),
        ).toBe(1);
        expect(await inReplyWindow(numberHash(`+${waId}`))).toBe(false);
    });

    it("keeps Saroh's own number on its path", async () => {
        env.META_WA_PHONE_NUMBER_ID = uniq("saroh");
        try {
            const waId = digits();
            const inbox = await prisma.messagingWebhookInbox.count();
            await post(
                messagesChange(
                    env.META_WA_PHONE_NUMBER_ID,
                    inboundText({
                        wamid: `wamid.${uniq("s")}`,
                        body: "code",
                        waId,
                    }),
                ),
            );
            expect(await inReplyWindow(numberHash(`+${waId}`))).toBe(true);
            expect(await prisma.messagingWebhookInbox.count()).toBe(inbox);
        } finally {
            delete env.META_WA_PHONE_NUMBER_ID;
        }
    });

    it("drops an unknown number's change with a counted log when Saroh's number is set", async () => {
        env.META_WA_PHONE_NUMBER_ID = uniq("saroh");
        try {
            const waId = digits();
            const inbox = await prisma.messagingWebhookInbox.count();
            await post(
                messagesChange(
                    uniq("nobody"),
                    inboundText({
                        wamid: `wamid.${uniq("u")}`,
                        body: "?",
                        waId,
                    }),
                ),
            );
            expect(await prisma.messagingWebhookInbox.count()).toBe(inbox);
            expect(await inReplyWindow(numberHash(`+${waId}`))).toBe(false);
            expect(warn).toHaveBeenCalledWith(
                expect.stringContaining(
                    "meta_webhook_dropped field=messages reason=unknown",
                ),
            );
        } finally {
            delete env.META_WA_PHONE_NUMBER_ID;
        }
    });

    it("drops a disconnected number's change", async () => {
        const b = await business("DISCONNECTED");
        await post(
            messagesChange(
                b.numberId,
                inboundText({
                    wamid: `wamid.${uniq("d")}`,
                    body: "Hi",
                    waId: digits(),
                }),
            ),
        );
        expect(
            await prisma.messagingWebhookInbox.count({
                where: { channelId: b.channelId },
            }),
        ).toBe(0);
        expect(warn).toHaveBeenCalledWith(
            expect.stringContaining("reason=disconnected"),
        );
    });

    it("routes a template change by account; one for no business goes to Saroh's template health", async () => {
        const b = await business();
        const value = { event: "APPROVED", message_template_name: "x" };
        await post(
            envelope("message_template_status_update", value, b.accountId),
        );
        expect(
            await prisma.messagingWebhookInbox.count({
                where: { channelId: b.channelId },
            }),
        ).toBe(1);
        expect(templateEvent).not.toHaveBeenCalled();
        await post(
            envelope(
                "message_template_status_update",
                value,
                uniq("saroh-waba"),
            ),
        );
        expect(templateEvent).toHaveBeenCalledWith(
            "message_template_status_update",
            value,
        );
    });

    it("takes a body near Meta's 3 MB limit", async () => {
        const b = await business();
        const body = "x".repeat(2_900_000);
        await post(
            messagesChange(
                b.numberId,
                inboundText({
                    wamid: `wamid.${uniq("big")}`,
                    body,
                    waId: digits(),
                }),
            ),
        );
        expect(await drain(b.orgId)).toEqual([]);
        const [c] = await conversations(b.channelId);
        expect(c.messages[0].body).toHaveLength(2_900_000);
    });
});

describe("inbound messages", () => {
    it("stores a repeat once and keeps the window on the newest message", async () => {
        const b = await business();
        const waId = digits();
        const t = Math.floor(Date.now() / 1000);
        const first = messagesChange(
            b.numberId,
            inboundText({
                wamid: `wamid.${uniq("1")}`,
                body: "one",
                waId,
                timestamp: String(t - 60),
            }),
        );
        const second = messagesChange(
            b.numberId,
            inboundText({
                wamid: `wamid.${uniq("2")}`,
                body: "two",
                waId,
                timestamp: String(t - 120),
            }),
        );
        await post(first);
        await post(first);
        await post(second);
        expect(await drain(b.orgId)).toEqual([]);
        const [c, ...more] = await conversations(b.channelId);
        expect(more).toHaveLength(0);
        expect(c.messages.map((m) => m.body)).toEqual(["two", "one"]);
        expect(c).toMatchObject({
            externalUserId: waId,
            phone: `+${waId}`,
            profileName: "Asha",
            status: "OPEN",
        });
        expect(c.lastInboundAt?.getTime()).toBe((t - 60) * 1000);
        expect(c.firstUnansweredAt?.getTime()).toBe((t - 120) * 1000);
        expect(
            await prisma.messagingWebhookInbox.count({
                where: { channelId: b.channelId, status: "DONE" },
            }),
        ).toBe(3);
    });

    it("never puts the window ahead of now", async () => {
        const b = await business();
        const future = String(Math.floor(Date.now() / 1000) + 3600);
        await post(
            messagesChange(
                b.numberId,
                inboundText({
                    wamid: `wamid.${uniq("f")}`,
                    body: "x",
                    waId: digits(),
                    timestamp: future,
                }),
            ),
        );
        await drain(b.orgId);
        const [c] = await conversations(b.channelId);
        expect(c.lastInboundAt!.getTime()).toBeLessThanOrEqual(Date.now());
    });

    it("keys on the BSUID with no phone, and moves a wa_id conversation onto it", async () => {
        const b = await business();
        const bsuid = `US.${uniq("")}`;
        await post(
            messagesChange(
                b.numberId,
                inboundText({
                    wamid: `wamid.${uniq("b")}`,
                    body: "hidden",
                    bsuid,
                }),
            ),
        );
        await drain(b.orgId);
        let [c] = await conversations(b.channelId);
        expect(c).toMatchObject({
            externalUserId: bsuid,
            phone: null,
            contactId: null,
        });

        const waId = digits();
        const other = `US.${uniq("")}`;
        await post(
            messagesChange(
                b.numberId,
                inboundText({ wamid: `wamid.${uniq("w")}`, body: "old", waId }),
            ),
        );
        await post(
            messagesChange(
                b.numberId,
                inboundText({
                    wamid: `wamid.${uniq("w")}`,
                    body: "new",
                    waId,
                    bsuid: other,
                }),
            ),
        );
        expect(await drain(b.orgId)).toEqual([]);
        const all = await conversations(b.channelId);
        expect(all).toHaveLength(2);
        c = all.find((x) => x.externalUserId === other)!;
        expect(c.phone).toBe(`+${waId}`);
        expect(c.messages.map((m) => m.body)).toEqual(["old", "new"]);
    });

    it("links a customer only on an exact phone", async () => {
        const b = await business();
        const waId = digits();
        const contact = await prisma.contact.create({
            data: {
                organizationId: b.orgId,
                email: `${uniq("c")}@example.com`,
                phone: `+${waId}`,
            },
        });
        await post(
            messagesChange(
                b.numberId,
                inboundText({ wamid: `wamid.${uniq("l")}`, body: "hi", waId }),
            ),
        );
        const loose = digits();
        await prisma.contact.create({
            data: {
                organizationId: b.orgId,
                email: `${uniq("c")}@example.com`,
                phone: `0${loose}`,
            },
        });
        await post(
            messagesChange(
                b.numberId,
                inboundText({
                    wamid: `wamid.${uniq("l")}`,
                    body: "hi",
                    waId: loose,
                }),
            ),
        );
        await drain(b.orgId);
        const all = await conversations(b.channelId);
        expect(all.find((c) => c.externalUserId === waId)?.contactId).toBe(
            contact.id,
        );
        expect(
            all.find((c) => c.externalUserId === loose)?.contactId,
        ).toBeNull();
    });

    it("moves a conversation to the new BSUID on user_changed_user_id", async () => {
        const b = await business();
        const old = `US.${uniq("")}`;
        const next = `US.${uniq("")}`;
        await post(
            messagesChange(
                b.numberId,
                inboundText({
                    wamid: `wamid.${uniq("r")}`,
                    body: "hi",
                    bsuid: old,
                }),
            ),
        );
        await post(messagesChange(b.numberId, userChangedUserId(old, next)));
        expect(await drain(b.orgId)).toEqual([]);
        const all = await conversations(b.channelId);
        expect(all.map((c) => c.externalUserId)).toEqual([next]);
        expect(all[0].messages).toHaveLength(1);
    });
});

describe("statuses", () => {
    async function sent(
        b: Awaited<ReturnType<typeof business>>,
        status: "QUEUED" | "SENT" = "QUEUED",
    ) {
        const conversation = await prisma.conversation.create({
            data: {
                organizationId: b.orgId,
                channelId: b.channelId,
                externalUserId: digits(),
            },
        });
        const wamid = `wamid.${uniq("o")}`;
        const message = await prisma.conversationMessage.create({
            data: {
                organizationId: b.orgId,
                conversationId: conversation.id,
                direction: "OUT",
                kind: "TEXT",
                body: "Your table is ready",
                externalId: wamid,
                status,
            },
        });
        const now = () =>
            prisma.conversationMessage.findUniqueOrThrow({
                where: { id: message.id },
            });
        return { wamid, now };
    }

    it("only moves forward, whatever order Meta sends them in", async () => {
        const b = await business();
        const m = await sent(b);
        for (const s of ["read", "delivered", "sent", "failed"]) {
            await post(
                messagesChange(b.numberId, statusOf(m.wamid, s, 131026)),
            );
        }
        expect(await drain(b.orgId)).toEqual([]);
        expect(await m.now()).toMatchObject({
            status: "READ",
            errorCode: null,
            pricingCategory: "service",
        });
    });

    it("fails only from queued or sent, keeping Meta's code", async () => {
        const b = await business();
        const m = await sent(b, "SENT");
        await post(
            messagesChange(b.numberId, statusOf(m.wamid, "failed", 131049)),
        );
        await post(messagesChange(b.numberId, statusOf(m.wamid, "delivered")));
        expect(await drain(b.orgId)).toEqual([]);
        expect(await m.now()).toMatchObject({
            status: "FAILED",
            errorCode: 131049,
        });
    });

    it("an unknown wamid fails the job so it retries, the change marked FAILED", async () => {
        const b = await business();
        await post(
            messagesChange(
                b.numberId,
                statusOf(`wamid.${uniq("x")}`, "delivered"),
            ),
        );
        const errors = await drain(b.orgId);
        expect(errors).toHaveLength(1);
        const [row] = await prisma.messagingWebhookInbox.findMany({
            where: { channelId: b.channelId },
        });
        expect(row).toMatchObject({ status: "FAILED", error: "Error" });
    });
});

describe("user_preferences", () => {
    it("Stop revokes WhatsApp marketing consent; an older Resume doesn't undo it", async () => {
        const b = await business();
        const waId = digits();
        const contact = await prisma.contact.create({
            data: {
                organizationId: b.orgId,
                email: `${uniq("p")}@example.com`,
                phone: `+${waId}`,
            },
        });
        const t = Math.floor(Date.now() / 1000);
        await post(
            envelope(
                "user_preferences",
                userPreference({
                    phoneNumberId: b.numberId,
                    waId,
                    value: "stop",
                    timestamp: t - 10,
                }),
            ),
        );
        await post(
            envelope(
                "user_preferences",
                userPreference({
                    phoneNumberId: b.numberId,
                    waId,
                    value: "resume",
                    timestamp: t - 100,
                }),
            ),
        );
        expect(await drain(b.orgId)).toEqual([]);
        const consent = await prisma.consent.findUniqueOrThrow({
            where: {
                contactId_channel: {
                    contactId: contact.id,
                    channel: "WHATSAPP_MARKETING",
                },
            },
        });
        expect(consent.status).toBe("REVOKED");
    });
});

describe("inbox retention", () => {
    it("deletes changes past 7 days, but not a held business's", async () => {
        const b = await business();
        const held = await business();
        await prisma.organization.update({
            where: { id: held.orgId },
            data: { legalHoldAt: new Date() },
        });
        const old = new Date(Date.now() - INBOX_KEEP_MS - 60_000);
        for (const x of [b, held]) {
            await prisma.messagingWebhookInbox.create({
                data: {
                    organizationId: x.orgId,
                    channelId: x.channelId,
                    source: "s",
                    field: "messages",
                    payload: {},
                    createdAt: old,
                },
            });
            await prisma.messagingWebhookInbox.create({
                data: {
                    organizationId: x.orgId,
                    channelId: x.channelId,
                    source: "s",
                    field: "messages",
                    payload: {},
                },
            });
        }
        await new InboxRetentionJob().sweep(new Date());
        expect(
            await prisma.messagingWebhookInbox.count({
                where: { channelId: b.channelId },
            }),
        ).toBe(1);
        expect(
            await prisma.messagingWebhookInbox.count({
                where: { channelId: held.channelId },
            }),
        ).toBe(2);
    });
});
