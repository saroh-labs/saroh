import type { Job } from "@saroh/database";
import { prisma, runInOrgContext } from "@saroh/database";

import { encryptWithKey } from "../../../common/crypto";
import type { OrganizationContext } from "../../../common/types/organization-context";
import { AuditService } from "../../audit/audit.service";
import type { ModuleAvailabilityService } from "../../capabilities/module-availability.service";
import { CommunicationsService } from "../../communications/communications.service";
import { CustomerEmailsService } from "../../communications/customer-emails/customer-emails.service";
import { NoticeSettingsService } from "../../communications/notice-settings.service";
import type { CommsProviderFactory } from "../../communications/providers/provider.port";
import { OrderKitchenService } from "../../orders/order-kitchen.service";
import { FixedWindowRateLimiter } from "../../rate-limits/fixed-window";
import { CUSTOMER_NOTIFY_TYPE } from "../../site-accounts/customer-notify-queue";
import {
    CustomerNotifyHandler,
    CustomerNotifyService,
} from "../../site-accounts/customer-notify.handler";
import { FakeWaGraph } from "../meta/fake-wa-graph";
import { channelTokenKey } from "../sealing";
import { MESSAGES_SEND_TYPE, MessagesSendHandler } from "../send/send.job";
import { AutomaticMessagesService } from "./automatic.service";
import {
    queueWhatsAppNotice,
    UNPROVEN_NOTICES_PER_DAY,
} from "./whatsapp-notice";

/**
 * Automatic messages on WhatsApp (WA5, U7) on a real database: an order's
 * Ready goes as the row's approved template, once, to a customer with a
 * phone who said yes, and `messages.send` sends it; each reason it doesn't
 * go; and the list and switch API.
 */

let n = 0;
const uniq = (p: string) => `${p}-${process.pid}-${++n}`;
const kitchen = new OrderKitchenService();
const notify = new CustomerNotifyHandler(
    new CustomerNotifyService(new CommunicationsService()),
);

const BODY = "Hi {{1}}, your order {{2}}: {{3}}";

async function business(
    opts: { phone?: string | null; consent?: string | null } = {},
) {
    const org = await prisma.organization.create({
        data: { name: "Rye & Co.", slug: uniq("wa-auto") },
    });
    const user = await prisma.user.create({
        data: { email: `${uniq("owner")}@example.com` },
    });
    const ctx: OrganizationContext = {
        organizationId: org.id,
        userId: user.id,
        role: "OWNER",
    };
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
    const template = await prisma.whatsAppTemplate.create({
        data: {
            organizationId: org.id,
            channelId: channel.id,
            name: "order_update",
            language: "en",
            category: "UTILITY",
            status: "APPROVED",
            components: [{ type: "BODY", text: BODY }],
        },
    });
    const contact = await prisma.contact.create({
        data: {
            organizationId: org.id,
            email: "asha@example.com",
            firstName: "Asha",
            phone: opts.phone === undefined ? "+919876500001" : opts.phone,
        },
    });
    if (opts.consent !== null) {
        await prisma.consent.create({
            data: {
                organizationId: org.id,
                contactId: contact.id,
                channel: "WHATSAPP",
                status: opts.consent ?? "GRANTED",
            },
        });
    }
    await prisma.whatsAppNotice.create({
        data: {
            organizationId: org.id,
            rowKey: "ORDER_STEPS",
            templateId: template.id,
            variables: {
                "body.1": "first_name",
                "body.2": "order_number",
                "body.3": "summary",
            },
        },
    });
    return { ctx, channel, template, contactId: contact.id };
}

type Biz = Awaited<ReturnType<typeof business>>;

/** A paid pick-up order of the contact's, moved to Ready: its notice job. */
async function readyOrder(b: Biz): Promise<{ job: Job; number: string }> {
    const org = b.ctx.organizationId;
    const account = await prisma.customerAccount.create({
        data: {
            organizationId: org,
            contactId: b.contactId,
            email: "asha@example.com",
            emailVerifiedAt: new Date(),
        },
    });
    const store = await prisma.store.create({
        data: {
            name: "Rye & Co.",
            slug: uniq("wa-store"),
            organizationId: org,
        },
    });
    const customer = await prisma.customer.create({
        data: {
            storeId: store.id,
            organizationId: org,
            email: "asha@example.com",
            firstName: "Asha",
        },
    });
    const number = uniq("ORD");
    const order = await prisma.order.create({
        data: {
            storeId: store.id,
            organizationId: org,
            orderId: number,
            customerId: customer.id,
            customerAccountId: account.id,
            subtotal: "100.00",
            total: "100.00",
            currency: "INR",
            status: "PROCESSING",
            paymentStatus: "PAID",
            stage: "PREPARING",
            fulfilment: "PICKUP",
            placedOnline: true,
        },
    });
    await kitchen.moveStage(b.ctx, order.id, { to: "READY" });
    const job = await prisma.job.findFirstOrThrow({
        where: { organizationId: org, type: CUSTOMER_NOTIFY_TYPE },
    });
    return { job, number };
}

const waMessages = (organizationId: string) =>
    prisma.conversationMessage.findMany({ where: { organizationId } });
const sendJobs = (organizationId: string) =>
    prisma.job.findMany({
        where: { organizationId, type: MESSAGES_SEND_TYPE },
    });

/** The WhatsApp leg alone, as `customer.notify` calls it. */
const leg = (b: Biz, eventKey = uniq("event")) =>
    runInOrgContext(b.ctx.organizationId, () =>
        prisma.$transaction((tx) =>
            queueWhatsAppNotice(tx, {
                organizationId: b.ctx.organizationId,
                kind: "ORDER_READY",
                eventKey,
                contactId: b.contactId,
                names: { business: "Rye & Co.", firstName: "Asha" },
                sentence: "Your order ORD-1 is ready for pick-up.",
                vars: { kind: "ORDER_READY", order: { number: "ORD-1" } },
                link: () => Promise.resolve(null),
                now: new Date(),
            }),
        ),
    );

afterAll(() => prisma.$disconnect());

describe("a notice on WhatsApp", () => {
    const graph = new FakeWaGraph();
    const send = new MessagesSendHandler(graph);
    beforeEach(() => graph.reset());

    it("an order's Ready goes once as the row's template, and messages.send sends it", async () => {
        const b = await business();
        const { job, number } = await readyOrder(b);
        await notify.handle(job);
        await notify.handle(job);

        const [m, ...more] = await waMessages(b.ctx.organizationId);
        expect(more).toHaveLength(0);
        expect(m).toMatchObject({
            direction: "OUT",
            kind: "TEMPLATE",
            source: "NOTICE",
            status: "QUEUED",
            templateId: b.template.id,
        });
        const conversation = await prisma.conversation.findUniqueOrThrow({
            where: { id: m.conversationId },
        });
        expect(conversation).toMatchObject({
            channelId: b.channel.id,
            externalUserId: "919876500001",
            phone: "+919876500001",
            contactId: b.contactId,
        });

        const jobs = await sendJobs(b.ctx.organizationId);
        expect(jobs).toHaveLength(1);
        await send.handle(jobs[0]);
        expect(graph.sends).toHaveLength(1);
        expect(graph.sends[0]).toMatchObject({
            phoneNumberId: b.channel.externalId,
            template: {
                to: "919876500001",
                name: "order_update",
                language: "en",
                components: [
                    {
                        type: "body",
                        parameters: [
                            { type: "text", text: "Asha" },
                            { type: "text", text: number },
                            {
                                type: "text",
                                text: expect.stringContaining(number),
                            },
                        ],
                    },
                ],
            },
        });
        const sent = await prisma.conversationMessage.findUniqueOrThrow({
            where: { id: m.id },
        });
        expect(sent.status).toBe("SENT");
        expect(sent.externalId).toMatch(/^wamid\./);
    });

    it("goes to the customer's own number, not a chat from another number linked to them", async () => {
        const b = await business();
        const elsewhere = await prisma.conversation.create({
            data: {
                organizationId: b.ctx.organizationId,
                channelId: b.channel.id,
                externalUserId: "15550109999",
                phone: "+15550109999",
                contactId: b.contactId,
                lastMessageAt: new Date(),
            },
        });
        const out = await leg(b);
        expect(out).toHaveProperty("queued");
        const [m] = await waMessages(b.ctx.organizationId);
        const c = await prisma.conversation.findUniqueOrThrow({
            where: { id: m.conversationId },
        });
        expect(c.id).not.toBe(elsewhere.id);
        expect(c.phone).toBe("+919876500001");
    });

    it("a number its customer never proved: a few a day, and none after a stop on that number", async () => {
        const b = await business();
        for (let i = 0; i < UNPROVEN_NOTICES_PER_DAY; i++) {
            expect(await leg(b)).toHaveProperty("queued");
        }
        expect(await leg(b)).toEqual({ skipped: "unproven_limit" });
        const prove = (phoneTrusted: boolean) =>
            prisma.contact.update({
                where: { id: b.contactId },
                data: { phoneTrusted },
            });
        await prove(true);
        expect(await leg(b)).toHaveProperty("queued");

        await prisma.contact.create({
            data: {
                organizationId: b.ctx.organizationId,
                email: `${uniq("meera")}@example.com`,
                phone: "+919876500001",
                consents: {
                    create: {
                        organizationId: b.ctx.organizationId,
                        channel: "WHATSAPP",
                        status: "REVOKED",
                    },
                },
            },
        });
        await prove(false);
        expect(await leg(b)).toEqual({ skipped: "stopped_number" });
    });

    it("the same notice and contact again writes nothing (noticeKey)", async () => {
        const b = await business();
        await expect(leg(b, "same")).resolves.toHaveProperty("queued");
        await expect(leg(b, "same")).resolves.toBeNull();
        expect(await waMessages(b.ctx.organizationId)).toHaveLength(1);
        expect(await sendJobs(b.ctx.organizationId)).toHaveLength(1);
    });

    it.each([
        ["no consent", { consent: null }, "no_consent"],
        ["consent revoked", { consent: "REVOKED" }, "no_consent"],
        ["no phone", { phone: null }, "no_phone"],
        ["a phone that isn't E.164", { phone: "98765 00001" }, "no_phone"],
    ] as const)("%s: skipped, nothing written", async (_, opts, reason) => {
        const b = await business(opts);
        await expect(leg(b)).resolves.toEqual({ skipped: reason });
        expect(await waMessages(b.ctx.organizationId)).toHaveLength(0);
        expect(await sendJobs(b.ctx.organizationId)).toHaveLength(0);
    });

    it("a template not approved, recategorised or paused: skipped", async () => {
        const b = await business();
        const set = (data: object) =>
            prisma.whatsAppTemplate.update({
                where: { id: b.template.id },
                data,
            });
        await set({ status: "PENDING" });
        await expect(leg(b)).resolves.toEqual({
            skipped: "template_not_approved",
        });
        await set({ status: "APPROVED", category: "MARKETING" });
        await expect(leg(b)).resolves.toEqual({
            skipped: "template_not_approved",
        });
        await set({
            category: "UTILITY",
            pausedUntil: new Date(Date.now() + 3_600_000),
        });
        await expect(leg(b)).resolves.toEqual({ skipped: "template_paused" });
        expect(await waMessages(b.ctx.organizationId)).toHaveLength(0);
    });

    it("the row off, or a blank with no detail: nothing goes", async () => {
        const b = await business();
        await prisma.whatsAppNotice.update({
            where: {
                organizationId_rowKey: {
                    organizationId: b.ctx.organizationId,
                    rowKey: "ORDER_STEPS",
                },
            },
            data: {
                variables: {
                    "body.1": "first_name",
                    "body.2": "amount",
                    "body.3": "summary",
                },
            },
        });
        await expect(leg(b)).resolves.toEqual({ skipped: "missing_detail" });
        await prisma.whatsAppNotice.updateMany({
            where: { organizationId: b.ctx.organizationId },
            data: { enabled: false },
        });
        await expect(leg(b)).resolves.toBeNull();
        expect(await waMessages(b.ctx.organizationId)).toHaveLength(0);
    });

    it("Meta refusing the send: FAILED, no retry", async () => {
        const b = await business();
        await leg(b);
        const [job] = await sendJobs(b.ctx.organizationId);
        graph.failNext("sendTemplate", "unknown");
        await send.handle(job);
        const [m] = await waMessages(b.ctx.organizationId);
        expect(m.status).toBe("FAILED");
    });
});

describe("Automatic messages API", () => {
    // Every module on; Emails' test-send pieces are never reached here.
    const availability = {
        evaluate: () =>
            Promise.resolve({
                rolloutAllowed: true,
                configured: true,
                entitled: true,
            }),
    } as unknown as ModuleAvailabilityService;
    const service = new AutomaticMessagesService(
        new CustomerEmailsService(
            new NoticeSettingsService(availability, new AuditService()),
            {} as CommsProviderFactory,
            new FixedWindowRateLimiter(1, 60_000),
            () => Promise.reject(new Error("no test sends here")),
            new FixedWindowRateLimiter(1, 60_000),
        ),
    );
    const as = <T>(ctx: OrganizationContext, fn: () => Promise<T>) =>
        runInOrgContext(ctx.organizationId, fn);

    it("lists Emails' rows with their WhatsApp state and the approved templates", async () => {
        const b = await business();
        const view = await as(b.ctx, () => service.list(b.ctx));
        const rows = view.groups.flatMap((g) => g.rows);
        expect(rows.map((r) => r.key)).not.toContain("SIGN_IN_CODE");
        expect(rows.find((r) => r.key === "ORDER_STEPS")).toMatchObject({
            email: { alwaysOn: true, on: true },
            whatsapp: { enabled: true, template: { id: b.template.id } },
        });
        expect(view.templates).toEqual([
            expect.objectContaining({
                id: b.template.id,
                slots: ["body.1", "body.2", "body.3"],
            }),
        ]);
    });

    it("turns a row on with a template, checks its blanks, and turns it off", async () => {
        const b = await business();
        await expect(
            as(b.ctx, () =>
                service.save(b.ctx, "BOOKING", {
                    enabled: true,
                    templateId: b.template.id,
                    variableMap: {
                        "body.1": "first_name",
                        "body.2": "order_number",
                    },
                }),
            ),
        ).rejects.toThrow("Choose what fills");
        const on = await as(b.ctx, () =>
            service.save(b.ctx, "BOOKING", {
                enabled: true,
                templateId: b.template.id,
                variableMap: {
                    "body.1": "first_name",
                    "body.2": "booking_time",
                    "body.3": "summary",
                },
            }),
        );
        expect(on.whatsapp).toMatchObject({ enabled: true });
        const off = await as(b.ctx, () =>
            service.save(b.ctx, "BOOKING", { enabled: false }),
        );
        expect(off.whatsapp).toMatchObject({ enabled: false });
        await expect(
            as(b.ctx, () =>
                service.save(b.ctx, "SIGN_IN_CODE", { enabled: true }),
            ),
        ).rejects.toThrow();
    });

    it("refuses a template that isn't approved", async () => {
        const b = await business();
        await prisma.whatsAppTemplate.update({
            where: { id: b.template.id },
            data: { status: "PENDING" },
        });
        await expect(
            as(b.ctx, () =>
                service.save(b.ctx, "COURSE", {
                    enabled: true,
                    templateId: b.template.id,
                }),
            ),
        ).rejects.toThrow("approved utility");
    });

    it("a member without comms:manage can't change it", async () => {
        const b = await business();
        const member = { ...b.ctx, role: "MEMBER" as const };
        await expect(
            as(b.ctx, () =>
                service.save(member, "ORDER_STEPS", { enabled: false }),
            ),
        ).rejects.toThrow();
    });
});
