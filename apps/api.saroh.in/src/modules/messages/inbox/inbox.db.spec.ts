/**
 * Messages › Inbox (WA2, DEC-306, U5) against a real Postgres: free text
 * only inside WhatsApp's 24 hours; a template outside them only to a
 * customer who said yes; a send is QUEUED with its job and the job sends
 * on the fake Graph (SENT with the wamid, or FAILED with Meta's code);
 * Meta's statuses still only move forward for a send; the list pages
 * WhatsApp conversations and site threads together without repeats;
 * another business's conversation is a 404; opening marks it read, at
 * Meta once. Under `TEST_RLS=on` the services run in the business's
 * context.
 *
 * Runs in the integration project (TEST_DATABASE_URL).
 */
import type { Job } from "@saroh/database";
import { prisma } from "@saroh/database";

import { statusOf } from "../../../../test/fixtures/meta/whatsapp";
import { encryptWithKey } from "../../../common/crypto";
import type { OrganizationContext } from "../../../common/types/organization-context";
import { env } from "../../../env";
import type { OrgAction } from "../../organizations/organization-policy";
import { SocialMetaError } from "../../social/meta/social-meta.port";
import { FakeWaGraph } from "../meta/fake-wa-graph";
import { channelTokenKey } from "../sealing";
import { MESSAGES_SEND_TYPE, MessagesSendHandler } from "../send/send.job";
import { FIELD_HANDLERS } from "../webhook/fields";
import { listKeys } from "./inbox-list";
import { InboxService } from "./inbox.service";
import { unreadConversationCount } from "./window";

let n = 0;
const uniq = (p: string) => `${p}-${process.pid}-${++n}`;
const HOUR = 60 * 60 * 1000;

const graph = new FakeWaGraph();
const inbox = new InboxService(graph);
const sender = new MessagesSendHandler(graph);

async function business() {
    const org = await prisma.organization.create({
        data: { name: "Prana Yoga Studio", slug: uniq("wa-inbox") },
    });
    const owner = await prisma.user.create({
        data: { email: `${uniq("owner")}@example.com`, name: "Akash Rao" },
    });
    await prisma.membership.create({
        data: { organizationId: org.id, userId: owner.id, role: "OWNER" },
    });
    const sealed = encryptWithKey("biz-token", channelTokenKey());
    const channel = await prisma.messageChannel.create({
        data: {
            organizationId: org.id,
            kind: "WHATSAPP",
            externalId: uniq("pnid"),
            accountId: uniq("waba"),
            address: "+1 555 010 0000",
            tokenCiphertext: sealed.ciphertext,
            tokenIv: sealed.iv,
            tokenAuthTag: sealed.authTag,
        },
    });
    const ctx: OrganizationContext = {
        organizationId: org.id,
        userId: owner.id,
        role: "OWNER",
    };
    return { ctx, channel, orgId: org.id };
}

type Biz = Awaited<ReturnType<typeof business>>;

async function conversation(
    b: Biz,
    opts: { lastInboundAt?: Date | null; contactId?: string; at?: Date } = {},
) {
    const inbound =
        opts.lastInboundAt === undefined
            ? new Date(Date.now() - HOUR)
            : opts.lastInboundAt;
    const c = await prisma.conversation.create({
        data: {
            organizationId: b.orgId,
            channelId: b.channel.id,
            externalUserId: uniq("1555010"),
            phone: "+15550100001",
            profileName: "Meera",
            contactId: opts.contactId,
            lastInboundAt: inbound,
            lastMessageAt: opts.at ?? inbound ?? new Date(),
        },
    });
    if (inbound) {
        await prisma.conversationMessage.create({
            data: {
                organizationId: b.orgId,
                conversationId: c.id,
                direction: "IN",
                kind: "TEXT",
                body: "Can I bring a friend tomorrow?",
                externalId: uniq("wamid.in"),
                status: "RECEIVED",
                createdAt: inbound,
            },
        });
    }
    return c;
}

async function template(b: Biz, status = "APPROVED", category = "UTILITY") {
    return prisma.whatsAppTemplate.create({
        data: {
            organizationId: b.orgId,
            channelId: b.channel.id,
            name: uniq("follow_up").replace(/-/g, "_"),
            language: "en",
            category,
            status,
            components: [
                { type: "BODY", text: "Hi {{first_name}}, following up." },
            ],
        },
    });
}

async function contact(b: Biz, consent?: "GRANTED" | "REVOKED") {
    const c = await prisma.contact.create({
        data: {
            organizationId: b.orgId,
            firstName: "Dev",
            lastName: "Arora",
            email: `${uniq("dev")}@example.com`,
        },
    });
    if (consent) {
        await prisma.consent.create({
            data: {
                organizationId: b.orgId,
                contactId: c.id,
                channel: "WHATSAPP",
                status: consent,
            },
        });
    }
    return c;
}

/** The job queued for a message, as the worker would claim it. */
async function jobFor(messageId: string): Promise<Job> {
    const jobs = await prisma.job.findMany({
        where: { type: MESSAGES_SEND_TYPE },
        orderBy: { createdAt: "desc" },
        take: 50,
    });
    const job = jobs.find(
        (j) =>
            (j.payload as { conversationMessageId?: string })
                .conversationMessageId === messageId,
    );
    if (!job) throw new Error("no send job");
    return job;
}

const statusOfMessage = (id: string) =>
    prisma.conversationMessage.findUniqueOrThrow({
        where: { id },
        select: { status: true, externalId: true, errorCode: true },
    });

beforeEach(() => graph.reset());
afterAll(() => prisma.$disconnect());

describe("the reply window", () => {
    it("takes free text inside the 24 hours and queues it with its job", async () => {
        const b = await business();
        const c = await conversation(b);
        const m = await inbox.sendText(b.ctx, c.id, { body: "Of course!" });
        expect(m).toMatchObject({
            direction: "OUT",
            kind: "TEXT",
            status: "QUEUED",
            mine: true,
            by: "Akash Rao",
        });
        await expect(jobFor(m.id)).resolves.toMatchObject({
            organizationId: b.orgId,
            status: "PENDING",
        });
    });

    it("refuses free text once the 24 hours have passed", async () => {
        const b = await business();
        const c = await conversation(b, {
            lastInboundAt: new Date(Date.now() - 25 * HOUR),
        });
        await expect(
            inbox.sendText(b.ctx, c.id, { body: "Hello?" }),
        ).rejects.toMatchObject({
            status: 409,
            response: { details: { code: "WINDOW_CLOSED" } },
        });
        expect(
            await prisma.conversationMessage.count({
                where: { conversationId: c.id, direction: "OUT" },
            }),
        ).toBe(0);
    });
});

describe("templates and consent", () => {
    it("outside the window, starts again only with the customer's yes", async () => {
        const b = await business();
        const t = await template(b);
        const no = await contact(b);
        const yes = await contact(b, "GRANTED");
        const closed = new Date(Date.now() - 48 * HOUR);
        const without = await conversation(b, {
            lastInboundAt: closed,
            contactId: no.id,
        });
        const unknown = await conversation(b, { lastInboundAt: null });
        const granted = await conversation(b, {
            lastInboundAt: closed,
            contactId: yes.id,
        });
        const variables = { first_name: "Dev" };

        for (const c of [without, unknown]) {
            await expect(
                inbox.sendTemplate(b.ctx, c.id, {
                    templateId: t.id,
                    variables,
                }),
            ).rejects.toMatchObject({
                status: 409,
                response: { details: { code: "NO_CONSENT" } },
            });
        }
        const m = await inbox.sendTemplate(b.ctx, granted.id, {
            templateId: t.id,
            variables,
        });
        expect(m).toMatchObject({
            kind: "TEMPLATE",
            status: "QUEUED",
            body: "Hi Dev, following up.",
            template: t.name,
        });
    });

    it("inside the window needs no consent, but an approved template with every detail", async () => {
        const b = await business();
        const c = await conversation(b);
        const pending = await template(b, "PENDING");
        await expect(
            inbox.sendTemplate(b.ctx, c.id, {
                templateId: pending.id,
                variables: { first_name: "Meera" },
            }),
        ).rejects.toMatchObject({ status: 409 });
        const t = await template(b);
        await expect(
            inbox.sendTemplate(b.ctx, c.id, {
                templateId: t.id,
                variables: {},
            }),
        ).rejects.toMatchObject({ status: 400 });
        await expect(
            inbox.sendTemplate(b.ctx, c.id, {
                templateId: t.id,
                variables: { first_name: "Meera" },
            }),
        ).resolves.toMatchObject({ status: "QUEUED" });
    });

    it("refuses an offer to someone who said no to offers", async () => {
        const b = await business();
        const who = await contact(b, "GRANTED");
        await prisma.consent.create({
            data: {
                organizationId: b.orgId,
                contactId: who.id,
                channel: "WHATSAPP_MARKETING",
                status: "REVOKED",
            },
        });
        const offer = await template(b, "APPROVED", "MARKETING");
        const c = await conversation(b, {
            lastInboundAt: new Date(Date.now() - 48 * HOUR),
            contactId: who.id,
        });
        await expect(
            inbox.sendTemplate(b.ctx, c.id, {
                templateId: offer.id,
                variables: { first_name: "Dev" },
            }),
        ).rejects.toMatchObject({
            response: { details: { code: "MARKETING_STOPPED" } },
        });
    });
});

describe("a no is honoured inside the 24 hours", () => {
    it("refuses a reply and a template to someone who said no to WhatsApp", async () => {
        const b = await business();
        const who = await contact(b, "REVOKED");
        const c = await conversation(b, { contactId: who.id });
        const t = await template(b);
        await expect(
            inbox.sendText(b.ctx, c.id, { body: "Still there?" }),
        ).rejects.toMatchObject({
            status: 409,
            response: { details: { code: "WHATSAPP_STOPPED" } },
        });
        await expect(
            inbox.sendTemplate(b.ctx, c.id, {
                templateId: t.id,
                variables: { first_name: "Dev" },
            }),
        ).rejects.toMatchObject({
            response: { details: { code: "WHATSAPP_STOPPED" } },
        });
        expect(
            await prisma.conversationMessage.count({
                where: { conversationId: c.id, direction: "OUT" },
            }),
        ).toBe(0);
    });

    it("refuses an offer inside the window to someone who said no to offers, not a reply", async () => {
        const b = await business();
        const who = await contact(b);
        await prisma.consent.create({
            data: {
                organizationId: b.orgId,
                contactId: who.id,
                channel: "WHATSAPP_MARKETING",
                status: "REVOKED",
            },
        });
        const c = await conversation(b, { contactId: who.id });
        const offer = await template(b, "APPROVED", "MARKETING");
        await expect(
            inbox.sendTemplate(b.ctx, c.id, {
                templateId: offer.id,
                variables: { first_name: "Dev" },
            }),
        ).rejects.toMatchObject({
            response: { details: { code: "MARKETING_STOPPED" } },
        });
        await expect(
            inbox.sendText(b.ctx, c.id, { body: "Your class is at 7." }),
        ).resolves.toMatchObject({ status: "QUEUED" });
    });

    it("lets an unknown number who wrote first be answered", async () => {
        const b = await business();
        const c = await conversation(b);
        await expect(
            inbox.sendText(b.ctx, c.id, { body: "Hello!" }),
        ).resolves.toMatchObject({ status: "QUEUED" });
    });

    it("never sends a message written before they said no", async () => {
        const b = await business();
        const who = await contact(b, "GRANTED");
        const c = await conversation(b, { contactId: who.id });
        const m = await inbox.sendText(b.ctx, c.id, { body: "See you!" });
        await prisma.consent.update({
            where: {
                contactId_channel: { contactId: who.id, channel: "WHATSAPP" },
            },
            data: { status: "REVOKED" },
        });
        await sender.handle(await jobFor(m.id));
        expect((await statusOfMessage(m.id)).status).toBe("FAILED");
        expect(graph.sends).toHaveLength(0);
    });
});

describe("the send job", () => {
    it("sends on the business's number and records the wamid as SENT", async () => {
        const b = await business();
        const c = await conversation(b);
        const m = await inbox.sendText(b.ctx, c.id, { body: "See you!" });
        await sender.handle(await jobFor(m.id));
        const row = await statusOfMessage(m.id);
        expect(row.status).toBe("SENT");
        expect(row.externalId).toBe(graph.sends[0].messageId);
        expect(graph.sends[0]).toMatchObject({
            phoneNumberId: b.channel.externalId,
            text: { to: "15550100001", body: "See you!" },
        });
        // A second run (a retried job) sends nothing more.
        await sender.handle(await jobFor(m.id));
        expect(graph.sends).toHaveLength(1);
    });

    it("sends a template with its named details", async () => {
        const b = await business();
        const c = await conversation(b);
        const t = await template(b);
        const m = await inbox.sendTemplate(b.ctx, c.id, {
            templateId: t.id,
            variables: { first_name: "Meera" },
        });
        await sender.handle(await jobFor(m.id));
        expect(graph.sends[0].template).toEqual({
            to: "15550100001",
            name: t.name,
            language: "en",
            components: [
                {
                    type: "body",
                    parameters: [
                        {
                            type: "text",
                            parameter_name: "first_name",
                            text: "Meera",
                        },
                    ],
                },
            ],
        });
    });

    it("marks a refusal FAILED with Meta's numeric code", async () => {
        const b = await business();
        const c = await conversation(b);
        const m = await inbox.sendText(b.ctx, c.id, { body: "Hi" });
        jest.spyOn(graph, "sendText").mockRejectedValueOnce(
            new SocialMetaError("unknown", "400:131047"),
        );
        await sender.handle(await jobFor(m.id));
        await expect(statusOfMessage(m.id)).resolves.toMatchObject({
            status: "FAILED",
            errorCode: 131047,
        });
    });

    it("tries again while Meta is busy, and fails on the last attempt", async () => {
        const b = await business();
        const c = await conversation(b);
        const m = await inbox.sendText(b.ctx, c.id, { body: "Hi" });
        const job = await jobFor(m.id);
        jest.spyOn(graph, "sendText").mockRejectedValue(
            new SocialMetaError("retry", "503:2"),
        );
        await expect(sender.handle(job)).rejects.toBeInstanceOf(
            SocialMetaError,
        );
        expect((await statusOfMessage(m.id)).status).toBe("QUEUED");
        await sender.handle({ ...job, attempts: job.maxAttempts - 1 });
        await expect(statusOfMessage(m.id)).resolves.toMatchObject({
            status: "FAILED",
            errorCode: 2,
        });
        jest.restoreAllMocks();
    });

    it("tells the business's webhooks once when a send is sent or refused (U11)", async () => {
        const b = await business();
        await prisma.webhookEndpoint.create({
            data: {
                organizationId: b.orgId,
                createdByUserId: b.ctx.userId,
                url: "https://hooks.example.com/saroh",
                events: ["message.status_changed"],
                secretCiphertext: "x",
                secretIv: "x",
                secretAuthTag: "x",
            },
        });
        const c = await conversation(b);
        const ok = await inbox.sendText(b.ctx, c.id, { body: "Hi" });
        const no = await inbox.sendText(b.ctx, c.id, { body: "Again" });
        await sender.handle(await jobFor(ok.id));
        await sender.handle(await jobFor(ok.id));
        jest.spyOn(graph, "sendText").mockRejectedValueOnce(
            new SocialMetaError("unknown", "400:131047"),
        );
        await sender.handle(await jobFor(no.id));
        const events = await prisma.webhookDelivery.findMany({
            where: { organizationId: b.orgId, event: "message.status_changed" },
        });
        expect(events).toHaveLength(2);
    });

    it("keeps statuses moving forward for a send", async () => {
        const b = await business();
        const c = await conversation(b);
        const m = await inbox.sendText(b.ctx, c.id, { body: "Hi" });
        await sender.handle(await jobFor(m.id));
        const { externalId } = await statusOfMessage(m.id);
        const apply = (status: string) =>
            FIELD_HANDLERS.messages({
                organizationId: b.orgId,
                channelId: b.channel.id,
                value: statusOf(externalId!, status),
            });
        await apply("read");
        await apply("delivered");
        await apply("failed");
        expect((await statusOfMessage(m.id)).status).toBe("READ");
    });
});

describe("the list", () => {
    const area = env.SITE_ACCOUNT_AREA;
    afterAll(() => {
        env.SITE_ACCOUNT_AREA = area;
    });

    it("pages WhatsApp conversations and site threads together, newest first, without repeats", async () => {
        env.SITE_ACCOUNT_AREA = "on";
        const b = await business();
        const base = Date.now() - 10 * HOUR;
        const at = (i: number) => new Date(base + i * 60_000);
        const convs = await Promise.all(
            [0, 2, 4].map((i) => conversation(b, { lastInboundAt: at(i) })),
        );
        const threads = [];
        for (const i of [1, 3]) {
            const who = await contact(b);
            const t = await prisma.customerThread.create({
                data: {
                    organizationId: b.orgId,
                    contactId: who.id,
                    lastMessageAt: at(i),
                },
            });
            await prisma.customerThreadMessage.create({
                data: {
                    organizationId: b.orgId,
                    threadId: t.id,
                    author: "CUSTOMER",
                    body: "Is the studio open on Sunday?",
                    createdAt: at(i),
                },
            });
            threads.push(t);
        }
        const seen: string[] = [];
        let after: { at: Date; id: string } | null = null;
        for (let page = 0; page < 5; page++) {
            const keys = await listKeys(prisma, {
                organizationId: b.orgId,
                userId: b.ctx.userId,
                view: "all",
                status: "OPEN",
                channel: null,
                siteThreads: true,
                after,
                limit: 2,
            });
            const rows = keys.slice(0, 2);
            seen.push(...rows.map((k) => `${k.kind}:${k.id}`));
            if (keys.length <= 2) break;
            const last = rows[rows.length - 1];
            after = { at: last.lastMessageAt, id: last.id };
        }
        expect(seen).toEqual([
            `WHATSAPP:${convs[2].id}`,
            `SITE:${threads[1].id}`,
            `WHATSAPP:${convs[1].id}`,
            `SITE:${threads[0].id}`,
            `WHATSAPP:${convs[0].id}`,
        ]);

        const page = await inbox.list(b.ctx, {});
        expect(page.rows.map((r) => r.id)).toEqual(
            seen.map((s) => s.split(":")[1]),
        );
        expect(page.rows[0]).toMatchObject({
            kind: "WHATSAPP",
            name: "Meera",
            unread: true,
            preview: { body: "Can I bring a friend tomorrow?", mine: false },
        });
        expect(page.rows[1]).toMatchObject({
            kind: "SITE",
            name: "Dev Arora",
            unread: true,
        });
        expect(page.team).toEqual([
            { userId: b.ctx.userId, name: "Akash Rao" },
        ]);
        // Mine and Done never list a site thread; the channel filter keeps to one.
        expect((await inbox.list(b.ctx, { view: "mine" })).rows).toEqual([]);
        expect(
            (await inbox.list(b.ctx, { channel: "SITE" })).rows.map(
                (r) => r.kind,
            ),
        ).toEqual(["SITE", "SITE"]);
        await expect(
            inbox.list(b.ctx, { cursor: "not-a-cursor" }),
        ).rejects.toMatchObject({ status: 400 });
    });

    it("filters by assignee and Done", async () => {
        const b = await business();
        const mine = await conversation(b);
        const open = await conversation(b);
        await inbox.update(b.ctx, mine.id, { assigneeUserId: b.ctx.userId });
        await inbox.update(b.ctx, open.id, { status: "DONE" });
        expect(
            (await inbox.list(b.ctx, { view: "mine" })).rows.map((r) => r.id),
        ).toEqual([mine.id]);
        expect(
            (
                await inbox.list(b.ctx, {
                    view: "unassigned",
                    channel: "WHATSAPP",
                })
            ).rows,
        ).toEqual([]);
        expect(
            (await inbox.list(b.ctx, { status: "DONE" })).rows.map((r) => r.id),
        ).toEqual([open.id]);
    });

    it("gives a conversation only to someone who can answer", async () => {
        const b = await business();
        const c = await conversation(b);
        const viewer = await prisma.user.create({
            data: { email: `${uniq("viewer")}@example.com`, name: "Ritu" },
        });
        await prisma.membership.create({
            data: {
                organizationId: b.orgId,
                userId: viewer.id,
                role: "REVIEWER",
            },
        });
        await expect(
            inbox.update(b.ctx, c.id, { assigneeUserId: viewer.id }),
        ).rejects.toMatchObject({ status: 400 });
        await expect(
            inbox.update(b.ctx, c.id, { assigneeUserId: null }),
        ).resolves.toEqual({ status: "OPEN", assignee: null });
    });
});

describe("one business only", () => {
    it("answers another business's conversation as not there", async () => {
        const mine = await business();
        const theirs = await business();
        const c = await conversation(theirs);
        const calls = [
            () => inbox.conversation(mine.ctx, c.id),
            () => inbox.sendText(mine.ctx, c.id, { body: "Hi" }),
            () => inbox.addNote(mine.ctx, c.id, { body: "note" }),
            () => inbox.update(mine.ctx, c.id, { status: "DONE" }),
            () => inbox.markRead(mine.ctx, c.id),
        ];
        for (const call of calls) {
            await expect(call()).rejects.toMatchObject({ status: 404 });
        }
        const [first] = await prisma.conversationMessage.findMany({
            where: { conversationId: c.id },
        });
        await expect(inbox.media(mine.ctx, first.id)).rejects.toMatchObject({
            status: 404,
        });
        expect((await inbox.list(mine.ctx, {})).rows).toEqual([]);
    });

    it("refuses replies and notes to someone who may only read", async () => {
        const b = await business();
        const c = await conversation(b);
        const reader: OrganizationContext = {
            ...b.ctx,
            role: "MEMBER",
            actions: new Set<OrgAction>(["message:read"]),
        };
        await expect(inbox.conversation(reader, c.id)).resolves.toMatchObject({
            canWrite: false,
        });
        await expect(
            inbox.sendText(reader, c.id, { body: "Hi" }),
        ).rejects.toMatchObject({ status: 403 });
        await expect(
            inbox.addNote(reader, c.id, { body: "x" }),
        ).rejects.toMatchObject({ status: 403 });
    });
});

describe("read marks", () => {
    it("opening clears unread, and tells Meta once", async () => {
        const b = await business();
        const c = await conversation(b);
        expect(await unreadConversationCount(prisma, b.orgId)).toBe(1);
        await inbox.markRead(b.ctx, c.id);
        expect(await unreadConversationCount(prisma, b.orgId)).toBe(0);
        expect(graph.reads).toHaveLength(1);
        await inbox.markRead(b.ctx, c.id);
        expect(graph.reads).toHaveLength(1);
        expect((await inbox.list(b.ctx, {})).rows[0].unread).toBe(false);
    });

    it("keeps notes for the team, apart from what was sent", async () => {
        const b = await business();
        const c = await conversation(b);
        await inbox.addNote(b.ctx, c.id, { body: "Riya is her friend" });
        const view = await inbox.conversation(b.ctx, c.id);
        expect(view.messages.map((m) => m.direction)).toEqual(["IN", "NOTE"]);
        expect(view.windowClosesAt).not.toBeNull();
        expect(
            await prisma.job.count({
                where: { organizationId: b.orgId, type: MESSAGES_SEND_TYPE },
            }),
        ).toBe(0);
    });
});
