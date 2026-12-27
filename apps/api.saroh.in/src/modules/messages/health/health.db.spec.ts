import { Logger } from "@nestjs/common";
import { prisma, runInOrgContext } from "@saroh/database";

import { encryptWithKey } from "../../../common/crypto";
import type { OrganizationContext } from "../../../common/types/organization-context";
import { tellTeam } from "../../notifications/team-alert.handler";
import type { TeamAlertPayload } from "../../notifications/team-alerts";
import { TEAM_ALERT_TYPE } from "../../notifications/team-alerts";
import { FakeWaGraph } from "../meta/fake-wa-graph";
import { channelTokenKey } from "../sealing";
import { FIELD_HANDLERS } from "../webhook/fields";
import type { Health } from "./health";
import { HealthRefreshJob } from "./health-refresh.job";
import { WhatsAppHealthService } from "./health.service";

/**
 * WhatsApp health and coexistence (WA15, DEC-306, U9) on a real database:
 * each health webhook field, replays changing nothing, history and app
 * echoes stored without opening the reply window, contacts linked on an
 * exact phone only, the daily refresh, and each alert told once.
 */

let n = 0;
const uniq = (p: string) => `${p}-${process.pid}-${++n}`;
const DAY = 86_400_000;

async function business(opts: { coexistence?: boolean; health?: Health } = {}) {
    const org = await prisma.organization.create({
        data: { name: "Prana Yoga", slug: uniq("wa-h") },
    });
    const user = await prisma.user.create({
        data: { email: `${uniq("owner")}@example.com` },
    });
    const sealed = encryptWithKey("biz-token", channelTokenKey());
    const channel = await prisma.messageChannel.create({
        data: {
            organizationId: org.id,
            kind: "WHATSAPP",
            externalId: uniq("pnid"),
            accountId: uniq("waba"),
            address: "+1 555 010 0000",
            name: "Prana Yoga",
            coexistence: opts.coexistence ?? false,
            health: (opts.health ?? {
                quality: "GREEN",
                messagingLimit: "TIER_250",
            }) as object,
            tokenCiphertext: sealed.ciphertext,
            tokenIv: sealed.iv,
            tokenAuthTag: sealed.authTag,
        },
    });
    const ctx: OrganizationContext = {
        organizationId: org.id,
        userId: user.id,
        role: "OWNER",
    };
    return { orgId: org.id, channelId: channel.id, ctx };
}

type B = Awaited<ReturnType<typeof business>>;

function apply(b: B, field: string, value: unknown): Promise<void> {
    return runInOrgContext(b.orgId, () =>
        FIELD_HANDLERS[field]({
            organizationId: b.orgId,
            channelId: b.channelId,
            value,
        }),
    );
}

async function health(b: B) {
    const row = await prisma.messageChannel.findUniqueOrThrow({
        where: { id: b.channelId },
    });
    return { row, h: (row.health ?? {}) as Health };
}

async function alerts(b: B): Promise<TeamAlertPayload[]> {
    const jobs = await prisma.job.findMany({
        where: { organizationId: b.orgId, type: TEAM_ALERT_TYPE },
        orderBy: { createdAt: "asc" },
    });
    return jobs.map((j) => j.payload as TeamAlertPayload);
}

let warn: jest.SpyInstance;
beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, "warn").mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());
afterAll(() => prisma.$disconnect());

describe("health webhooks", () => {
    it("phone_number_quality_update keeps the new limit, tells once, and a replay tells nobody", async () => {
        const b = await business();
        const value = {
            display_phone_number: "15550100000",
            event: "UPGRADE",
            current_limit: "TIER_1K",
        };
        await apply(b, "phone_number_quality_update", value);
        await apply(b, "phone_number_quality_update", value);
        expect((await health(b)).h.messagingLimit).toBe("TIER_1K");
        expect(await alerts(b)).toEqual([
            expect.objectContaining({
                event: "whatsapp",
                about: "limit",
                value: "TIER_1K",
            }),
        ]);
    });

    it("FLAGGED drops quality to Low and remembers what it was", async () => {
        const b = await business();
        await apply(b, "phone_number_quality_update", {
            event: "FLAGGED",
            current_limit: "TIER_250",
        });
        const { h } = await health(b);
        expect(h).toMatchObject({ quality: "RED", previousQuality: "GREEN" });
        expect(
            (await alerts(b)).map((a) => a.event === "whatsapp" && a.about),
        ).toEqual(["quality"]);
    });

    it("phone_number_name_update: an approved name becomes the channel's", async () => {
        const b = await business();
        await apply(b, "phone_number_name_update", {
            decision: "APPROVED",
            requested_verified_name: "Prana Yoga Studio",
        });
        const { row, h } = await health(b);
        expect(row.name).toBe("Prana Yoga Studio");
        expect(h.nameDecision).toBe("APPROVED");
        await apply(b, "phone_number_name_update", {
            decision: "REJECTED",
            requested_verified_name: "Best Yoga Ever",
        });
        expect((await health(b)).row.name).toBe("Prana Yoga Studio");
    });

    it("account_update PARTNER_REMOVED needs a reconnect; account_review_update is kept", async () => {
        const b = await business();
        await apply(b, "account_update", { event: "PARTNER_REMOVED" });
        await apply(b, "account_review_update", { decision: "APPROVED" });
        const { row, h } = await health(b);
        expect(row.status).toBe("ATTENTION");
        expect(h).toMatchObject({
            removed: true,
            accountEvent: "PARTNER_REMOVED",
            review: "APPROVED",
        });
        const view = await runInOrgContext(b.orgId, () =>
            new WhatsAppHealthService().view(b.ctx),
        );
        expect(view.issues[0]).toEqual({ kind: "disconnected" });
    });

    it("account_alerts: a billing alert reads as no card and tells once; resolved, it clears", async () => {
        const b = await business({
            health: { quality: "GREEN", payment: "OK" },
        });
        const value = {
            alert_type: "PAYMENT_METHOD_MISSING",
            alert_severity: "CRITICAL",
            alert_status: "ACTIVE",
            alert_description: "words from Meta",
        };
        await apply(b, "account_alerts", value);
        await apply(b, "account_alerts", value);
        let { h } = await health(b);
        expect(h.payment).toBe("MISSING");
        expect(h.alerts).toHaveLength(1);
        expect(JSON.stringify(h)).not.toContain("words from Meta");
        expect(
            (await alerts(b)).map((a) => a.event === "whatsapp" && a.about),
        ).toEqual(["payment"]);
        await apply(b, "account_alerts", { ...value, alert_status: "NONE" });
        ({ h } = await health(b));
        expect(h).toMatchObject({ payment: "OK", alerts: [] });
    });

    it("a paused template tells the team once, and a replay tells nobody", async () => {
        const b = await business();
        const t = await prisma.whatsAppTemplate.create({
            data: {
                organizationId: b.orgId,
                channelId: b.channelId,
                metaId: uniq("meta"),
                name: "new_batch",
                language: "en",
                category: "MARKETING",
                status: "APPROVED",
                components: [{ type: "BODY", text: "Hi" }],
            },
        });
        const value = {
            event: "PAUSED",
            message_template_id: t.metaId,
            message_template_name: t.name,
            message_template_language: t.language,
            other_info: { title: "FIRST_PAUSE" },
        };
        await apply(b, "message_template_status_update", value);
        await apply(b, "message_template_status_update", value);
        const sent = await alerts(b);
        expect(sent).toEqual([
            expect.objectContaining({ about: "template-paused", value: t.id }),
        ]);
        const view = await runInOrgContext(b.orgId, () =>
            new WhatsAppHealthService().view(b.ctx),
        );
        expect(view.issues).toEqual([
            expect.objectContaining({
                kind: "template-paused",
                name: "new_batch",
            }),
        ]);
    });

    it("a rejected template tells the team once, and a replay tells nobody", async () => {
        const b = await business();
        const t = await prisma.whatsAppTemplate.create({
            data: {
                organizationId: b.orgId,
                channelId: b.channelId,
                metaId: uniq("meta"),
                name: "new_batch",
                language: "en",
                category: "MARKETING",
                status: "PENDING",
                components: [{ type: "BODY", text: "Hi" }],
            },
        });
        const value = {
            event: "REJECTED",
            reason: "INVALID_FORMAT",
            message_template_id: t.metaId,
            message_template_name: t.name,
            message_template_language: t.language,
        };
        await apply(b, "message_template_status_update", value);
        await apply(b, "message_template_status_update", value);
        const sent = await alerts(b);
        expect(sent).toEqual([
            expect.objectContaining({
                about: "template-rejected",
                value: t.id,
            }),
        ]);
        const told = await runInOrgContext(b.orgId, () =>
            prisma.$transaction((tx) => tellTeam(tx, b.orgId, sent[0])),
        );
        expect(told.told).toBe(true);
        const notice = await prisma.notification.findFirstOrThrow({
            where: { organizationId: b.orgId, type: "whatsapp.attention" },
        });
        expect(notice.title).toBe(`Your template "new_batch" wasn't approved`);
    });

    it("a template approved before the alert went tells nobody", async () => {
        const b = await business();
        const t = await prisma.whatsAppTemplate.create({
            data: {
                organizationId: b.orgId,
                channelId: b.channelId,
                name: "new_batch",
                language: "en",
                category: "MARKETING",
                status: "APPROVED",
                components: [{ type: "BODY", text: "Hi" }],
            },
        });
        const out = await runInOrgContext(b.orgId, () =>
            prisma.$transaction((tx) =>
                tellTeam(tx, b.orgId, {
                    event: "whatsapp",
                    about: "template-rejected",
                    channelId: b.channelId,
                    value: t.id,
                    since: new Date().toISOString(),
                }),
            ),
        );
        expect(out.told).toBe(false);
    });
});

describe("coexistence", () => {
    const waId = () =>
        `9198${String(Date.now() % 1e7).padStart(7, "0")}${++n % 10}`;

    it("history comes in once, as HISTORY, opening no reply window", async () => {
        const b = await business({ coexistence: true });
        const customer = waId();
        const at = Math.floor((Date.now() - 30 * DAY) / 1000);
        const value = {
            messaging_product: "whatsapp",
            history: [
                {
                    metadata: { phase: 0, chunk_order: 1, progress: 100 },
                    threads: [
                        {
                            id: customer,
                            messages: [
                                {
                                    from: customer,
                                    id: `wamid.${uniq("h")}`,
                                    timestamp: String(at),
                                    type: "text",
                                    text: { body: "Is the 7am class on?" },
                                },
                                {
                                    from: "15550100000",
                                    id: `wamid.${uniq("h")}`,
                                    timestamp: String(at + 60),
                                    type: "text",
                                    text: { body: "Yes, see you there" },
                                    history_context: { status: "READ" },
                                },
                            ],
                        },
                    ],
                },
            ],
        };
        await apply(b, "history", value);
        await apply(b, "history", value);
        const conversations = await prisma.conversation.findMany({
            where: { channelId: b.channelId },
            include: { messages: { orderBy: { createdAt: "asc" } } },
        });
        expect(conversations).toHaveLength(1);
        const [c] = conversations;
        expect(c).toMatchObject({
            status: "DONE",
            lastInboundAt: null,
            firstUnansweredAt: null,
            phone: `+${customer}`,
        });
        expect(c.lastMessageAt.getTime()).toBe((at + 60) * 1000);
        expect(
            c.messages.map((m) => [m.direction, m.source, m.status]),
        ).toEqual([
            ["IN", "HISTORY", "RECEIVED"],
            ["OUT", "HISTORY", "READ"],
        ]);
    });

    it("an echo from the Business app is stored once, as APP_ECHO, and answers the chat", async () => {
        const b = await business({ coexistence: true });
        const customer = waId();
        await apply(b, "messages", {
            contacts: [{ wa_id: customer, profile: { name: "Asha" } }],
            messages: [
                {
                    from: customer,
                    id: `wamid.${uniq("in")}`,
                    timestamp: String(Math.floor(Date.now() / 1000) - 120),
                    type: "text",
                    text: { body: "Hi" },
                },
            ],
        });
        const before = await prisma.conversation.findFirstOrThrow({
            where: { channelId: b.channelId },
        });
        expect(before.firstUnansweredAt).not.toBeNull();
        const value = {
            message_echoes: [
                {
                    from: "15550100000",
                    to: customer,
                    id: `wamid.${uniq("echo")}`,
                    timestamp: String(Math.floor(Date.now() / 1000) - 60),
                    type: "text",
                    text: { body: "Hello from the app" },
                },
            ],
        };
        await apply(b, "smb_message_echoes", value);
        await apply(b, "smb_message_echoes", value);
        const after = await prisma.conversation.findFirstOrThrow({
            where: { channelId: b.channelId },
            include: { messages: { orderBy: { createdAt: "asc" } } },
        });
        expect(after.firstUnansweredAt).toBeNull();
        expect(after.lastInboundAt).toEqual(before.lastInboundAt);
        expect(after.messages.map((m) => [m.direction, m.source])).toEqual([
            ["IN", "INBOX"],
            ["OUT", "APP_ECHO"],
        ]);
    });

    it("the app's contacts link a chat on an exact phone only, never on a shared one", async () => {
        const b = await business({ coexistence: true });
        const one = waId();
        const shared = waId();
        const asha = await prisma.contact.create({
            data: {
                organizationId: b.orgId,
                email: `${uniq("asha")}@example.com`,
                firstName: "Asha",
                phone: `+${one}`,
            },
        });
        for (const name of ["Ravi", "Ravi K"]) {
            await prisma.contact.create({
                data: {
                    organizationId: b.orgId,
                    email: `${uniq("ravi")}@example.com`,
                    firstName: name,
                    phone: `+${shared}`,
                },
            });
        }
        for (const id of [one, shared]) {
            // Conversations made before the customers existed: unlinked.
            await prisma.conversation.create({
                data: {
                    organizationId: b.orgId,
                    channelId: b.channelId,
                    externalUserId: id,
                    phone: `+${id}`,
                },
            });
        }
        await apply(b, "smb_app_state_sync", {
            state_sync: [
                {
                    type: "contact",
                    action: "add",
                    contact: {
                        full_name: "Someone else",
                        phone_number: `+${one}`,
                    },
                },
                {
                    type: "contact",
                    action: "add",
                    contact: { full_name: "Ravi", phone_number: shared },
                },
            ],
        });
        const rows = await prisma.conversation.findMany({
            where: { channelId: b.channelId },
            select: { externalUserId: true, contactId: true },
        });
        expect(rows.find((r) => r.externalUserId === one)?.contactId).toBe(
            asha.id,
        );
        expect(
            rows.find((r) => r.externalUserId === shared)?.contactId,
        ).toBeNull();
    });
});

describe("messages.health-refresh", () => {
    it("reads each number daily; quality down, no card and an idle Business app each tell once", async () => {
        const b = await business({ coexistence: true });
        const graph = new FakeWaGraph();
        const job = new HealthRefreshJob(graph);
        const opened = Math.floor((Date.now() - 15 * DAY) / 1000);
        graph.health = {
            qualityRating: "YELLOW",
            messagingLimit: "TIER_250",
            payment: "MISSING",
            appOpenedAt: opened,
        };
        await job.refreshAll();
        await job.refreshAll(new Date(Date.now() + DAY));
        const { h } = await health(b);
        expect(h).toMatchObject({
            quality: "YELLOW",
            previousQuality: "GREEN",
            payment: "MISSING",
            appOpenedAt: new Date(opened * 1000).toISOString(),
        });
        expect(
            (await alerts(b))
                .map((a) => a.event === "whatsapp" && a.about)
                .sort(),
        ).toEqual(["inactive", "payment", "quality"]);
        expect(
            await prisma.job.count({
                where: { type: "messages.health-refresh", status: "PENDING" },
            }),
        ).toBe(0);
    });

    it("one number's refusal leaves the rest read", async () => {
        await business();
        await business();
        const total = await prisma.messageChannel.count({
            where: {
                kind: "WHATSAPP",
                status: { not: "DISCONNECTED" },
                tokenCiphertext: { not: null },
            },
        });
        const graph = new FakeWaGraph();
        graph.failNext("readHealth", "auth");
        const read = await new HealthRefreshJob(graph).refreshAll();
        expect(read).toBe(total - 1);
    });

    it("schedules one waiting run", async () => {
        const job = new HealthRefreshJob(new FakeWaGraph());
        await job.ensureScheduled();
        await job.ensureScheduled();
        expect(
            await prisma.job.count({
                where: { type: "messages.health-refresh", status: "PENDING" },
            }),
        ).toBe(1);
        await prisma.job.deleteMany({
            where: { type: "messages.health-refresh" },
        });
    });
});

describe("the team is told once, and only while it stands", () => {
    it("writes one bell notice for a WhatsApp alert, however often it is queued", async () => {
        const b = await business({
            health: { quality: "GREEN", payment: "MISSING" },
        });
        const payload: TeamAlertPayload = {
            event: "whatsapp",
            about: "payment",
            channelId: b.channelId,
            value: "MISSING",
            since: new Date().toISOString(),
        };
        const tell = () =>
            runInOrgContext(b.orgId, () =>
                prisma.$transaction((tx) => tellTeam(tx, b.orgId, payload)),
            );
        expect((await tell()).told).toBe(true);
        expect((await tell()).told).toBe(false);
        const notices = await prisma.notification.findMany({
            where: { organizationId: b.orgId, type: "whatsapp.attention" },
        });
        expect(notices).toHaveLength(1);
        expect(notices[0].title).toBe("No payment method at Meta");
    });

    it("tells nothing once it no longer stands", async () => {
        const b = await business({
            health: { quality: "GREEN", payment: "OK" },
        });
        const out = await runInOrgContext(b.orgId, () =>
            prisma.$transaction((tx) =>
                tellTeam(tx, b.orgId, {
                    event: "whatsapp",
                    about: "payment",
                    channelId: b.channelId,
                    value: "MISSING",
                    since: new Date().toISOString(),
                }),
            ),
        );
        expect(out.told).toBe(false);
    });
});
