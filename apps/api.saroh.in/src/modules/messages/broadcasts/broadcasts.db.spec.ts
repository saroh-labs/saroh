import type { Prisma } from "@saroh/database";
import { prisma, runInOrgContext } from "@saroh/database";

import { encryptWithKey } from "../../../common/crypto";
import type { OrganizationContext } from "../../../common/types/organization-context";
import { tellTeam } from "../../notifications/team-alert.handler";
import type { TeamAlertPayload } from "../../notifications/team-alerts";
import { TEAM_ALERT_TYPE } from "../../notifications/team-alerts";
import { FixedWindowRateLimiter } from "../../rate-limits/fixed-window";
import { WhatsAppHealthService } from "../health/health.service";
import { FakeWaGraph } from "../meta/fake-wa-graph";
import { channelTokenKey } from "../sealing";
import { MESSAGES_SEND_TYPE, MessagesSendHandler } from "../send/send.job";
import { applyMessages } from "../webhook/messages-field";
import { BroadcastsService } from "./broadcasts.service";
import { META_LIMIT, RETRIED_TOMORROW } from "./defer";
import {
    BroadcastFanOutHandler,
    MESSAGES_BROADCAST_TYPE,
} from "./fan-out.handler";

/**
 * Broadcasts (WA4, U6) on a real database: who gets one and who is
 * skipped, the estimate from `WhatsAppRate`, the paced fan-out within the
 * day's limit, once-only, Meta's 131049 tried again tomorrow, cancelling,
 * and Meta's actual costs. Rates here are made up.
 */

let n = 0;
const uniq = (p: string) => `${p}-${process.pid}-${++n}`;
const BODY = "Hi {{1}}! A new batch starts on {{2}}.";

async function business(
    opts: { coexistence?: boolean; tier?: string; currency?: string } = {},
) {
    const org = await prisma.organization.create({
        data: { name: "Prana Yoga", slug: uniq("wa-bc") },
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
            currency: opts.currency ?? "INR",
            coexistence: opts.coexistence ?? false,
            health: { messagingLimit: opts.tier ?? "TIER_1K" },
            tokenCiphertext: sealed.ciphertext,
            tokenIv: sealed.iv,
            tokenAuthTag: sealed.authTag,
        },
    });
    const template = await prisma.whatsAppTemplate.create({
        data: {
            organizationId: org.id,
            channelId: channel.id,
            name: "new_batch",
            language: "en",
            category: "MARKETING",
            status: "APPROVED",
            components: [{ type: "BODY", text: BODY }],
        },
    });
    return { ctx, channel, template };
}

type Biz = Awaited<ReturnType<typeof business>>;

async function person(
    b: Biz,
    p: {
        name: string;
        phone: string | null;
        whatsapp?: string;
        offers?: string;
    },
): Promise<string> {
    const org = b.ctx.organizationId;
    const c = await prisma.contact.create({
        data: {
            organizationId: org,
            email: `${uniq(p.name.toLowerCase())}@example.com`,
            firstName: p.name,
            phone: p.phone,
        },
    });
    const consents: Prisma.ConsentCreateManyInput[] = [];
    if (p.whatsapp) {
        consents.push({
            organizationId: org,
            contactId: c.id,
            channel: "WHATSAPP",
            status: p.whatsapp,
        });
    }
    if (p.offers) {
        consents.push({
            organizationId: org,
            contactId: c.id,
            channel: "WHATSAPP_MARKETING",
            status: p.offers,
        });
    }
    if (consents.length) await prisma.consent.createMany({ data: consents });
    return c.id;
}

/** Two who get it (India, UAE) and one skipped for each reason. */
async function crowd(b: Biz) {
    return {
        asha: await person(b, {
            name: "Asha",
            phone: "+919876500001",
            whatsapp: "GRANTED",
        }),
        omar: await person(b, {
            name: "Omar",
            phone: "+971501234567",
            whatsapp: "GRANTED",
            offers: "GRANTED",
        }),
        stopped: await person(b, {
            name: "Ravi",
            phone: "+919876500002",
            whatsapp: "GRANTED",
            offers: "REVOKED",
        }),
        never: await person(b, { name: "Lena", phone: "+919876500003" }),
        noPhone: await person(b, {
            name: "Mira",
            phone: null,
            whatsapp: "GRANTED",
        }),
    };
}

const graph = new FakeWaGraph();
const service = new BroadcastsService(graph);
const fanOut = new BroadcastFanOutHandler();
const send = new MessagesSendHandler(graph);
const as = <T>(b: Biz, fn: () => Promise<T>) =>
    runInOrgContext(b.ctx.organizationId, fn);

const VARIABLES = {
    "body.1": { field: "first_name" },
    "body.2": { text: "5 Jan" },
};

async function draft(b: Biz) {
    return as(b, () =>
        service.create(b.ctx, {
            name: "New batch",
            templateId: b.template.id,
            audience: "ALL",
            variables: VARIABLES,
        }),
    );
}

const jobs = (org: string, type: string) =>
    prisma.job.findMany({
        where: { organizationId: org, type },
        orderBy: { runAt: "asc" },
    });

/** Runs the broadcast's waiting fan-out job at `now`. */
async function runFanOut(b: Biz, id: string, now: Date) {
    await as(b, () => fanOut.run(b.ctx.organizationId, id, now));
}

beforeAll(async () => {
    const from = new Date("2026-01-01T00:00:00Z");
    for (const [market, micros] of [
        ["IN", 1_000_000n],
        ["AE", 2_000_000n],
    ] as const) {
        await prisma.whatsAppRate.upsert({
            where: {
                currency_market_category_effectiveFrom: {
                    currency: "INR",
                    market,
                    category: "MARKETING",
                    effectiveFrom: from,
                },
            },
            create: {
                currency: "INR",
                market,
                category: "MARKETING",
                rateMicros: micros,
                effectiveFrom: from,
            },
            update: { rateMicros: micros },
        });
    }
});

beforeEach(() => graph.reset());
afterAll(() => prisma.$disconnect());

describe("broadcasts", () => {
    it("counts who gets it, who is skipped and why, and Meta's charge from the rates", async () => {
        const b = await business();
        await crowd(b);
        const e = await as(b, () =>
            service.estimate(b.ctx, {
                audience: "ALL",
                templateId: b.template.id,
            }),
        );
        expect(e.audience.count).toBe(2);
        expect(e.skipped).toEqual({ noConsent: 1, stopped: 1, noPhone: 1 });
        expect(e.estimate.lines).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    market: "IN",
                    name: "India",
                    count: 1,
                    rate: "1.00",
                    amount: "1.00",
                }),
                expect.objectContaining({
                    market: "AE",
                    count: 1,
                    rate: "2.00",
                    amount: "2.00",
                }),
            ]),
        );
        // 3.00 + GST 18% (0.54) = 3.54
        expect(e.estimate.tax).toEqual({ label: "GST 18%", amount: "0.54" });
        expect(e.estimate.total).toBe("3.54");
        expect(e.estimate.sarohCharge).toBe("0");
        expect(e.limit).toEqual({ perDay: 1000, leftToday: 1000 });
    });

    it("skips a yes on an unproven number someone else stopped, however it was typed", async () => {
        const b = await business();
        await person(b, {
            name: "Asha",
            phone: "98765 00001",
            whatsapp: "GRANTED",
            offers: "REVOKED",
        });
        const again = await person(b, {
            name: "Bela",
            phone: "+919876500001",
            whatsapp: "GRANTED",
        });
        const counts = async () => {
            const e = await as(b, () =>
                service.estimate(b.ctx, {
                    audience: "ALL",
                    templateId: b.template.id,
                }),
            );
            return [e.audience.count, e.skipped.stopped];
        };
        expect(await counts()).toEqual([0, 2]);
        // Proven theirs: their own yes stands.
        await prisma.contact.update({
            where: { id: again },
            data: { phoneTrusted: true },
        });
        expect(await counts()).toEqual([1, 1]);
    });

    it("sends once to each person who said yes, through the marketing sender", async () => {
        const b = await business();
        const people = await crowd(b);
        const d = await draft(b);
        await as(b, () => service.send(b.ctx, d.id, {}));
        const org = b.ctx.organizationId;
        const [run] = await jobs(org, MESSAGES_BROADCAST_TYPE);
        expect(run).toBeDefined();

        const now = new Date();
        await runFanOut(b, d.id, now);
        await runFanOut(b, d.id, now); // DONE already: nothing more

        const recipients = await prisma.broadcastRecipient.findMany({
            where: { broadcastId: d.id },
        });
        expect(recipients).toHaveLength(5);
        const skip = (id: string) =>
            recipients.find((r) => r.contactId === id)?.skipReason;
        expect(skip(people.stopped)).toBe("stopped");
        expect(skip(people.never)).toBe("no_consent");
        expect(skip(people.noPhone)).toBe("no_phone");
        expect(skip(people.asha)).toBeNull();

        const messages = await prisma.conversationMessage.findMany({
            where: { organizationId: org },
        });
        expect(messages).toHaveLength(2);
        expect(messages.every((m) => m.source === "BROADCAST")).toBe(true);
        const sends = await jobs(org, MESSAGES_SEND_TYPE);
        expect(sends).toHaveLength(2);
        const bc = await prisma.broadcast.findUniqueOrThrow({
            where: { id: d.id },
        });
        expect(bc.status).toBe("DONE");

        for (const j of sends) await send.handle(j);
        expect(graph.sends).toHaveLength(2);
        const toAsha = graph.sends.find(
            (s) => s.template?.to === "919876500001",
        );
        expect(toAsha?.template).toMatchObject({
            name: "new_batch",
            components: [
                {
                    type: "body",
                    parameters: [
                        { type: "text", text: "Asha" },
                        { type: "text", text: "5 Jan" },
                    ],
                },
            ],
        });
        const view = await as(b, () => service.get(b.ctx, d.id));
        expect(view.stats).toMatchObject({ sent: 2, skipped: 3, failed: 0 });
    });

    it("doesn't send to someone who stopped offers after the list was made", async () => {
        const b = await business();
        const people = await crowd(b);
        const d = await draft(b);
        await as(b, () => service.send(b.ctx, d.id, {}));
        await runFanOut(b, d.id, new Date());
        const org = b.ctx.organizationId;
        // Omar presses Stop on offers while his message waits.
        await prisma.consent.updateMany({
            where: { contactId: people.omar, channel: "WHATSAPP_MARKETING" },
            data: { status: "REVOKED" },
        });
        for (const j of await jobs(org, MESSAGES_SEND_TYPE)) {
            await send.handle(j);
        }
        expect(graph.sends.map((s) => s.template?.to)).toEqual([
            "919876500001",
        ]);
        const omar = await prisma.broadcastRecipient.findFirstOrThrow({
            where: { broadcastId: d.id, contactId: people.omar },
            include: { message: true },
        });
        expect(omar.skipReason).toBe("stopped");
        expect(omar.message?.status).toBe("FAILED");
    });

    it("paces a coexistence number at 20 a second and stops at the day's limit", async () => {
        const b = await business({ coexistence: true, tier: "TIER_2" });
        for (const name of ["A", "B", "C"]) {
            await person(b, {
                name,
                phone: `+9198765000${10 + name.charCodeAt(0)}`,
                whatsapp: "GRANTED",
            });
        }
        const d = await draft(b);
        await as(b, () => service.send(b.ctx, d.id, {}));
        const org = b.ctx.organizationId;
        const now = new Date();
        await runFanOut(b, d.id, now);

        const sends = await jobs(org, MESSAGES_SEND_TYPE);
        expect(sends).toHaveLength(2);
        expect(sends[1].runAt.getTime() - sends[0].runAt.getTime()).toBe(50);

        // Day's room gone: the next run writes nothing and looks again later.
        await runFanOut(b, d.id, now);
        expect(await jobs(org, MESSAGES_SEND_TYPE)).toHaveLength(2);
        const runs = await jobs(org, MESSAGES_BROADCAST_TYPE);
        expect(runs.at(-1)!.runAt.getTime()).toBe(now.getTime() + 3_600_000);
        const bc = await prisma.broadcast.findUniqueOrThrow({
            where: { id: d.id },
        });
        expect(bc.status).toBe("SENDING");

        // The team hears once that sends are held: queued per run, told once.
        await runFanOut(b, d.id, now);
        const held = (await jobs(org, TEAM_ALERT_TYPE)).filter(
            (j) => (j.payload as { about?: string }).about === "limit-reached",
        );
        expect(held.length).toBeGreaterThan(0);
        const told = [];
        for (const j of held) {
            told.push(
                await as(b, () =>
                    prisma.$transaction((tx) =>
                        tellTeam(tx, org, j.payload as TeamAlertPayload),
                    ),
                ),
            );
        }
        expect(told.filter((t) => t.told)).toHaveLength(1);
        const view = await as(b, () => new WhatsAppHealthService().view(b.ctx));
        expect(view.issues).toEqual([
            { kind: "limit-reached", limit: "TIER_2" },
        ]);
    });

    it("holds a broadcast while quality is Low, and looks again in an hour", async () => {
        const b = await business();
        await prisma.messageChannel.update({
            where: { id: b.channel.id },
            data: { health: { messagingLimit: "TIER_1K", quality: "RED" } },
        });
        await person(b, {
            name: "Asha",
            phone: "+919876500001",
            whatsapp: "GRANTED",
        });
        const d = await draft(b);
        await as(b, () => service.send(b.ctx, d.id, {}));
        const org = b.ctx.organizationId;
        const now = new Date();
        await runFanOut(b, d.id, now);
        expect(await jobs(org, MESSAGES_SEND_TYPE)).toHaveLength(0);
        const runs = await jobs(org, MESSAGES_BROADCAST_TYPE);
        expect(runs.at(-1)!.runAt.getTime()).toBe(now.getTime() + 3_600_000);
    });

    it("Meta's 131049 tries the person again tomorrow, once", async () => {
        const b = await business();
        await person(b, {
            name: "Asha",
            phone: "+919876500001",
            whatsapp: "GRANTED",
        });
        const d = await draft(b);
        await as(b, () => service.send(b.ctx, d.id, {}));
        await runFanOut(b, d.id, new Date());
        const org = b.ctx.organizationId;

        graph.failNextWithCode("sendTemplate", 131049);
        const [first] = await jobs(org, MESSAGES_SEND_TYPE);
        await send.handle(first);

        const r = await prisma.broadcastRecipient.findFirstOrThrow({
            where: { broadcastId: d.id },
            include: { message: true },
        });
        expect(r.skipReason).toBe(RETRIED_TOMORROW);
        expect(r.message?.status).toBe("QUEUED");
        const old = await prisma.conversationMessage.findFirstOrThrow({
            where: { organizationId: org, status: "FAILED" },
        });
        expect(old.errorCode).toBe(131049);
        const sends = await jobs(org, MESSAGES_SEND_TYPE);
        expect(sends).toHaveLength(2);
        const wait = sends[1].runAt.getTime() - Date.now();
        expect(wait).toBeGreaterThan(23 * 3_600_000);

        graph.failNextWithCode("sendTemplate", 131049);
        await send.handle(sends[1]);
        const again = await prisma.broadcastRecipient.findFirstOrThrow({
            where: { broadcastId: d.id },
        });
        expect(again.skipReason).toBe(META_LIMIT);
        expect(await jobs(org, MESSAGES_SEND_TYPE)).toHaveLength(2);
    });

    it("a 131049 failure from Meta's webhook also tries again tomorrow", async () => {
        const b = await business();
        await person(b, {
            name: "Asha",
            phone: "+919876500001",
            whatsapp: "GRANTED",
        });
        const d = await draft(b);
        await as(b, () => service.send(b.ctx, d.id, {}));
        await runFanOut(b, d.id, new Date());
        const org = b.ctx.organizationId;
        const [first] = await jobs(org, MESSAGES_SEND_TYPE);
        await send.handle(first);
        const sent = await prisma.conversationMessage.findFirstOrThrow({
            where: { organizationId: org, status: "SENT" },
        });
        await as(b, () =>
            applyMessages({
                organizationId: org,
                channelId: b.channel.id,
                value: {
                    statuses: [
                        {
                            id: sent.externalId,
                            status: "failed",
                            errors: [{ code: 131049 }],
                        },
                    ],
                },
            }),
        );
        const r = await prisma.broadcastRecipient.findFirstOrThrow({
            where: { broadcastId: d.id },
            include: { message: true },
        });
        expect(r.skipReason).toBe(RETRIED_TOMORROW);
        expect(r.message?.status).toBe("QUEUED");
        expect(await jobs(org, MESSAGES_SEND_TYPE)).toHaveLength(2);
    });

    it("cancelling stops what hasn't left", async () => {
        // A limit of one a day: the second person is still to be written.
        const b = await business({ tier: "TIER_1" });
        await crowd(b);
        const later = await draft(b);
        await as(b, () =>
            service.send(b.ctx, later.id, {
                at: new Date(Date.now() + 86_400_000).toISOString(),
            }),
        );
        await as(b, () => service.cancel(b.ctx, later.id));
        await runFanOut(b, later.id, new Date());
        expect(
            await prisma.broadcastRecipient.count({
                where: { broadcastId: later.id },
            }),
        ).toBe(0);

        const now = await draft(b);
        await as(b, () => service.send(b.ctx, now.id, {}));
        await runFanOut(b, now.id, new Date());
        const view = await as(b, () => service.cancel(b.ctx, now.id));
        expect(view.status).toBe("CANCELLED");
        expect(view.stats.queued).toBe(0);
        expect(view.skips.find((s) => s.reason === "cancelled")?.count).toBe(2);
        const org = b.ctx.organizationId;
        for (const j of await jobs(org, MESSAGES_SEND_TYPE)) {
            await send.handle(j);
        }
        expect(graph.sends).toHaveLength(0);
    });

    it("only a draft changes or sends; a member who can't manage can't", async () => {
        const b = await business();
        await crowd(b);
        const d = await draft(b);
        await as(b, () => service.send(b.ctx, d.id, {}));
        await expect(
            as(b, () => service.send(b.ctx, d.id, {})),
        ).rejects.toThrow(/Only a draft/);
        await expect(
            as(b, () =>
                service.create(
                    { ...b.ctx, role: "MEMBER" },
                    {
                        name: "x",
                        templateId: b.template.id,
                        audience: "ALL",
                    },
                ),
            ),
        ).rejects.toThrow();
    });

    it("shows Meta's own costs for the month, or says it has none", async () => {
        const b = await business();
        graph.pricing = [
            { start: 1, category: "MARKETING", volume: 20, cost: 10 },
            { start: 2, category: "UTILITY", volume: 10, cost: 2.5 },
            { start: 3, category: "MARKETING", volume: 1, cost: 0.5 },
        ];
        const c = await as(b, () => service.costs(b.ctx));
        expect(c).toMatchObject({
            available: true,
            currency: "INR",
            total: "13.00",
        });
        expect(c.lines).toContainEqual({
            category: "MARKETING",
            volume: 21,
            cost: "10.50",
        });

        graph.failNext("pricingAnalytics");
        const none = await as(b, () => service.costs(b.ctx));
        expect(none).toMatchObject({ available: false, lines: [] });
    });

    it("counts who stopped offers after it reached them", async () => {
        const b = await business();
        const c = await crowd(b);
        const d = await draft(b);
        await as(b, () => service.send(b.ctx, d.id, {}));
        await runFanOut(b, d.id, new Date());
        const org = b.ctx.organizationId;
        for (const j of await jobs(org, MESSAGES_SEND_TYPE)) {
            await send.handle(j);
        }
        // Omar taps Stop on the offer afterwards; Ravi had stopped before.
        await prisma.consent.update({
            where: {
                contactId_channel: {
                    contactId: c.omar,
                    channel: "WHATSAPP_MARKETING",
                },
            },
            data: {
                status: "REVOKED",
                source: "whatsapp_user_preferences",
                updatedAt: new Date(Date.now() + 60_000),
            },
        });
        const got = await as(b, () => service.get(b.ctx, d.id));
        expect(got.stats.stopped).toBe(1);
    });

    it("Send me a test goes to the member's own verified phone only, and counts nowhere", async () => {
        const b = await business();
        await crowd(b);
        const d = await draft(b);
        const org = b.ctx.organizationId;
        // No verified phone yet: refused, nothing sent.
        await expect(
            as(b, () => service.sendTest(b.ctx, d.id)),
        ).rejects.toThrow("verify your phone");
        await prisma.user.update({
            where: { id: b.ctx.userId },
            data: {
                name: "Priya Shah",
                phoneE164: `+9198${String(process.pid).padStart(8, "0").slice(-8)}`,
                phoneVerifiedAt: new Date(),
            },
        });
        graph.sends.length = 0;
        service.testLimiter = new FixedWindowRateLimiter(2, 3_600_000);
        const out = await as(b, () => service.sendTest(b.ctx, d.id));
        expect(out.to).toMatch(/^\+9198/);
        expect(graph.sends).toHaveLength(1);
        expect(graph.sends[0].template?.to).toBe(out.to.slice(1));
        expect(JSON.stringify(graph.sends[0].template?.components)).toContain(
            "Priya",
        );
        // Not a broadcast send: no recipient, no message, still a draft.
        expect(
            await prisma.broadcastRecipient.count({
                where: { organizationId: org, broadcastId: d.id },
            }),
        ).toBe(0);
        const got = await as(b, () => service.get(b.ctx, d.id));
        expect(got.status).toBe("DRAFT");
        expect(got.stats.sent).toBe(0);

        // Limited: the third in the hour is refused.
        await as(b, () => service.sendTest(b.ctx, d.id));
        await expect(
            as(b, () => service.sendTest(b.ctx, d.id)),
        ).rejects.toThrow("Try again in an hour");
        expect(graph.sends).toHaveLength(2);

        // While WhatsApp rates the number Low, tests wait like broadcasts.
        service.testLimiter = new FixedWindowRateLimiter(5, 3_600_000);
        await prisma.messageChannel.updateMany({
            where: { organizationId: org, kind: "WHATSAPP" },
            data: { health: { quality: "RED" } },
        });
        await expect(
            as(b, () => service.sendTest(b.ctx, d.id)),
        ).rejects.toThrow("rated your number Low");
        expect(graph.sends).toHaveLength(2);

        // A member who can't manage broadcasts can't send one.
        await expect(
            as(b, () => service.sendTest({ ...b.ctx, role: "MEMBER" }, d.id)),
        ).rejects.toThrow();
    });
});
