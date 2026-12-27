import { Logger } from "@nestjs/common";
import { prisma, runInOrgContext } from "@saroh/database";

import { tellTeam } from "../../notifications/team-alert.handler";
import { TEAM_ALERT_TYPE } from "../../notifications/team-alerts";
import { MESSAGES_SEND_TYPE } from "../send/queue";
import { FIELD_HANDLERS } from "../webhook/fields";
import { assignNewConversation } from "./assign";
import { queueAwayIfClosed } from "./away";
import { openStateAt } from "./open-hours";
import { checkUnanswered, UNANSWERED_ALERT_TYPE } from "./unanswered-alert.job";

/**
 * Team routing (WA16, DEC-306, U10) on a real database: new chats in turn
 * (fairly, also when they arrive at once), kept with the customer's last
 * person, never taken from whoever has one; the unanswered alert told once
 * per stretch and put off to opening time; the away message at most once
 * per 12 hours and only inside the reply window.
 */

let n = 0;
const uniq = (p: string) => `${p}-${process.pid}-${++n}`;
const MIN = 60_000;
const HOUR = 60 * MIN;

async function member(orgId: string, role: string, extra: string[] = []) {
    const user = await prisma.user.create({
        data: { email: `${uniq("u")}@example.com`, name: uniq("Person") },
    });
    await prisma.membership.create({
        data: {
            organizationId: orgId,
            userId: user.id,
            role,
            extraActions: extra,
        },
    });
    return user.id;
}

async function business(
    settings: {
        assignMode?: "NONE" | "ROTATION" | "STICKY";
        alertAfterMinutes?: number | null;
        awayOn?: boolean;
        awayMessage?: string | null;
    } = {},
) {
    const org = await prisma.organization.create({
        data: { name: "Prana Yoga", slug: uniq("wa-r") },
    });
    // Times below are read in UTC: open 9 am to 7 pm UTC (DEC-299 default).
    await prisma.businessProfile.create({
        data: { organizationId: org.id, timezone: "UTC" },
    });
    const owner = await member(org.id, "OWNER");
    const admin = await member(org.id, "ADMIN");
    const helper = await member(org.id, "MEMBER", ["message:write"]);
    // Reads messages only: never given a chat.
    const reader = await member(org.id, "MEMBER");
    const channel = await prisma.messageChannel.create({
        data: {
            organizationId: org.id,
            kind: "WHATSAPP",
            externalId: uniq("pnid"),
            address: "+1 555 010 0000",
        },
    });
    await prisma.messagesSettings.create({
        data: { organizationId: org.id, ...settings },
    });
    return {
        orgId: org.id,
        channelId: channel.id,
        writers: [owner, admin, helper].sort(),
        reader,
    };
}

type B = Awaited<ReturnType<typeof business>>;

/** One customer message through the webhook job's `messages` field. */
function inbound(b: B, waId: string, at: Date = new Date(Date.now() - MIN)) {
    return runInOrgContext(b.orgId, () =>
        FIELD_HANDLERS.messages({
            organizationId: b.orgId,
            channelId: b.channelId,
            value: {
                contacts: [{ wa_id: waId, profile: { name: "Asha" } }],
                messages: [
                    {
                        from: waId,
                        id: `wamid.${uniq("in")}`,
                        timestamp: String(Math.floor(at.getTime() / 1000)),
                        type: "text",
                        text: { body: "Is the 7am class on?" },
                    },
                ],
            },
        }),
    );
}

const phone = () => `9198${String(10_000_000 + n++).slice(-8)}`;

async function conversationOf(b: B, waId: string) {
    return prisma.conversation.findFirstOrThrow({
        where: { channelId: b.channelId, externalUserId: waId },
    });
}

let warn: jest.SpyInstance;
beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, "warn").mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());
afterAll(() => prisma.$disconnect());

describe("who gets a new chat", () => {
    it("NONE gives it to nobody", async () => {
        const b = await business({ assignMode: "NONE" });
        const w = phone();
        await inbound(b, w);
        expect((await conversationOf(b, w)).assigneeUserId).toBeNull();
    });

    it("ROTATION goes round who may answer, skipping who is left out and who only reads", async () => {
        const b = await business({ assignMode: "ROTATION" });
        const [first, second, third] = b.writers;
        await prisma.messagesSettings.update({
            where: { organizationId: b.orgId },
            data: { notInRotation: [second] },
        });
        const got: (string | null)[] = [];
        for (let i = 0; i < 4; i++) {
            const w = phone();
            await inbound(b, w);
            got.push((await conversationOf(b, w)).assigneeUserId);
        }
        expect(got).toEqual([first, third, first, third]);
    });

    it("ROTATION stays fair when chats arrive at once", async () => {
        const b = await business({ assignMode: "ROTATION" });
        const waIds = Array.from({ length: 6 }, () => phone());
        await Promise.all(waIds.map((w) => inbound(b, w)));
        const rows = await prisma.conversation.findMany({
            where: { channelId: b.channelId },
            select: { assigneeUserId: true },
        });
        const count = new Map<string | null, number>();
        for (const r of rows) {
            count.set(r.assigneeUserId, (count.get(r.assigneeUserId) ?? 0) + 1);
        }
        expect(rows).toHaveLength(6);
        expect(new Map([...count].sort())).toEqual(
            new Map(b.writers.map((id) => [id, 2])),
        );
    });

    it("STICKY keeps a customer with whoever last answered them", async () => {
        const b = await business({ assignMode: "STICKY" });
        const w = phone();
        const contact = await prisma.contact.create({
            data: {
                organizationId: b.orgId,
                email: `${uniq("c")}@example.com`,
                phone: `+${w}`,
            },
        });
        // Last answered on the website chat by the last writer in turn order.
        const site = await prisma.messageChannel.create({
            data: { organizationId: b.orgId, kind: "WEBCHAT" },
        });
        const old = await prisma.conversation.create({
            data: {
                organizationId: b.orgId,
                channelId: site.id,
                externalUserId: uniq("visitor"),
                contactId: contact.id,
                status: "DONE",
            },
        });
        const handler = b.writers[2];
        await prisma.conversationMessage.create({
            data: {
                organizationId: b.orgId,
                conversationId: old.id,
                direction: "OUT",
                kind: "TEXT",
                body: "See you at 7",
                status: "SENT",
                authorUserId: handler,
            },
        });
        await inbound(b, w);
        const c = await conversationOf(b, w);
        expect(c.contactId).toBe(contact.id);
        expect(c.assigneeUserId).toBe(handler);
        // Not a turn taken: the next stranger gets the first in turn.
        const other = phone();
        await inbound(b, other);
        expect((await conversationOf(b, other)).assigneeUserId).toBe(
            b.writers[0],
        );
    });

    it("STICKY without anyone to keep falls back to turns", async () => {
        const b = await business({ assignMode: "STICKY" });
        const w = phone();
        await inbound(b, w);
        expect((await conversationOf(b, w)).assigneeUserId).toBe(b.writers[0]);
    });

    it("never takes a chat from whoever has it, and gives one back after Done", async () => {
        const b = await business({ assignMode: "ROTATION" });
        const w = phone();
        await inbound(b, w);
        const c = await conversationOf(b, w);
        await prisma.conversation.update({
            where: { id: c.id },
            data: { assigneeUserId: b.writers[1], status: "DONE" },
        });
        await inbound(b, w);
        expect((await conversationOf(b, w)).assigneeUserId).toBe(b.writers[1]);
        // Nobody had it when it came back: it is given out again.
        await prisma.conversation.update({
            where: { id: c.id },
            data: { assigneeUserId: null, status: "DONE" },
        });
        await inbound(b, w);
        expect((await conversationOf(b, w)).assigneeUserId).toBe(b.writers[1]);
        // A direct call on a chat someone has changes nothing.
        expect(
            await runInOrgContext(b.orgId, () =>
                prisma.$transaction((tx) =>
                    assignNewConversation(tx, b.orgId, c.id, null),
                ),
            ),
        ).toBeNull();
    });
});

describe("the unanswered alert", () => {
    // 10:00 UTC on a past day: open (9 am to 7 pm UTC by default).
    const day = new Date(Date.UTC(2026, 10, 2, 10, 0, 0));

    async function stretch(b: B, at: Date) {
        const w = phone();
        await inbound(b, w, at);
        return conversationOf(b, w);
    }

    const check = (b: B, id: string, since: Date, now: Date) =>
        runInOrgContext(b.orgId, () =>
            prisma.$transaction((tx) =>
                checkUnanswered(tx, b.orgId, id, since, now),
            ),
        );

    it("is queued for the set minutes when a stretch begins, once", async () => {
        const b = await business({ alertAfterMinutes: 15 });
        const c = await stretch(b, day);
        await inbound(b, c.externalUserId, new Date(day.getTime() + MIN));
        const jobs = await prisma.job.findMany({
            where: { organizationId: b.orgId, type: UNANSWERED_ALERT_TYPE },
        });
        expect(jobs).toHaveLength(1);
        expect(jobs[0].runAt).toEqual(new Date(day.getTime() + 15 * MIN));
        expect(jobs[0].payload).toEqual({
            conversationId: c.id,
            since: day.toISOString(),
        });
    });

    it("tells whoever has the chat once per stretch", async () => {
        const b = await business({ assignMode: "ROTATION" });
        const c = await stretch(b, day);
        const now = new Date(day.getTime() + 11 * MIN);
        expect(await check(b, c.id, day, now)).toEqual({ told: true });
        const [job] = await prisma.job.findMany({
            where: { organizationId: b.orgId, type: TEAM_ALERT_TYPE },
        });
        const tell = () =>
            runInOrgContext(b.orgId, () =>
                prisma.$transaction((tx) =>
                    tellTeam(
                        tx,
                        b.orgId,
                        job.payload as never,
                        new Date(day.getTime() + 12 * MIN),
                    ),
                ),
            );
        expect((await tell()).told).toBe(true);
        expect((await tell()).told).toBe(false);
        const notices = await prisma.notification.findMany({
            where: { organizationId: b.orgId, type: "message.waiting" },
        });
        expect(notices).toHaveLength(1);
        expect(notices[0].userId).toBe(c.assigneeUserId);
        expect(notices[0].title).toBe("Asha is waiting for a reply");
    });

    it("tells the whole team when nobody has the chat", async () => {
        const b = await business();
        const c = await stretch(b, day);
        await check(b, c.id, day, new Date(day.getTime() + 11 * MIN));
        const [job] = await prisma.job.findMany({
            where: { organizationId: b.orgId, type: TEAM_ALERT_TYPE },
        });
        await runInOrgContext(b.orgId, () =>
            prisma.$transaction((tx) =>
                tellTeam(tx, b.orgId, job.payload as never),
            ),
        );
        const [notice] = await prisma.notification.findMany({
            where: { organizationId: b.orgId, type: "message.waiting" },
        });
        expect(notice.userId).toBeNull();
    });

    it("does nothing once answered, or with the alert off", async () => {
        const b = await business();
        const c = await stretch(b, day);
        await prisma.conversation.update({
            where: { id: c.id },
            data: { firstUnansweredAt: null },
        });
        const now = new Date(day.getTime() + 11 * MIN);
        expect(await check(b, c.id, day, now)).toEqual({ told: false });

        const off = await business({ alertAfterMinutes: null });
        const d = await stretch(off, day);
        expect(
            await prisma.job.count({
                where: {
                    organizationId: off.orgId,
                    type: UNANSWERED_ALERT_TYPE,
                },
            }),
        ).toBe(0);
        expect(await check(off, d.id, day, now)).toEqual({ told: false });
    });

    it("waits longer when the minutes were made longer", async () => {
        const b = await business({ alertAfterMinutes: 30 });
        const c = await stretch(b, day);
        const out = await check(
            b,
            c.id,
            day,
            new Date(day.getTime() + 11 * MIN),
        );
        expect(out).toEqual({
            told: false,
            until: new Date(day.getTime() + 30 * MIN),
        });
    });

    it("outside opening hours waits for the business to open", async () => {
        const b = await business();
        // 8 pm UTC: closed until 9 am the next day.
        const late = new Date(Date.UTC(2026, 10, 2, 20, 0, 0));
        const c = await stretch(b, late);
        const out = await check(
            b,
            c.id,
            late,
            new Date(late.getTime() + 11 * MIN),
        );
        const opens = new Date(Date.UTC(2026, 10, 3, 9, 0, 0));
        expect(out).toEqual({ told: false, until: opens });
        const waiting = await prisma.job.findMany({
            where: {
                organizationId: b.orgId,
                type: UNANSWERED_ALERT_TYPE,
                runAt: opens,
            },
        });
        expect(waiting).toHaveLength(1);
        expect(
            await prisma.job.count({
                where: { organizationId: b.orgId, type: TEAM_ALERT_TYPE },
            }),
        ).toBe(0);
        // At opening it is told.
        expect(await check(b, c.id, late, opens)).toEqual({ told: true });
    });
});

describe("the away message", () => {
    const closed = new Date(Date.UTC(2026, 10, 2, 22, 0, 0));
    const away = (b: B, id: string, inboundAt: Date, now: Date) =>
        runInOrgContext(b.orgId, () =>
            prisma.$transaction((tx) =>
                queueAwayIfClosed(tx, b.orgId, id, inboundAt, now),
            ),
        );

    async function chat(b: B) {
        const w = phone();
        // Long ago, so the real clock's away message plays no part.
        await inbound(b, w, new Date(Date.UTC(2026, 0, 5, 22, 0, 0)));
        return conversationOf(b, w);
    }

    const aways = (b: B) =>
        prisma.conversationMessage.findMany({
            where: { organizationId: b.orgId, source: "AWAY" },
        });

    it("answers while closed, at most once per 12 hours, and stays unanswered", async () => {
        const b = await business({
            awayOn: true,
            awayMessage: "We're closed now and reply at 9.",
        });
        const c = await chat(b);
        expect(await away(b, c.id, closed, closed)).toBe(true);
        const later = new Date(closed.getTime() + 2 * HOUR);
        expect(await away(b, c.id, later, later)).toBe(false);
        const [m] = await aways(b);
        expect(m).toMatchObject({
            direction: "OUT",
            kind: "TEXT",
            status: "QUEUED",
            body: "We're closed now and reply at 9.",
            authorUserId: null,
        });
        expect(
            await prisma.job.count({
                where: { organizationId: b.orgId, type: MESSAGES_SEND_TYPE },
            }),
        ).toBe(1);
        expect(
            (await conversationOf(b, c.externalUserId)).firstUnansweredAt,
        ).not.toBeNull();
        // 13 hours on, closed again: once more.
        const next = new Date(closed.getTime() + 24 * HOUR);
        expect(await away(b, c.id, next, next)).toBe(true);
        expect(await aways(b)).toHaveLength(2);
    });

    it("not while open, not off, and not outside the 24-hour window", async () => {
        const b = await business({ awayOn: true, awayMessage: "Closed." });
        const c = await chat(b);
        const open = new Date(Date.UTC(2026, 10, 2, 12, 0, 0));
        expect(await away(b, c.id, open, open)).toBe(false);
        const stale = new Date(closed.getTime() - 25 * HOUR);
        expect(await away(b, c.id, stale, closed)).toBe(false);
        const off = await business({ awayOn: false, awayMessage: "Closed." });
        const d = await chat(off);
        expect(await away(off, d.id, closed, closed)).toBe(false);
        expect(await aways(b)).toHaveLength(0);
        expect(await aways(off)).toHaveLength(0);
    });

    it("a week with no open day is always closed and never opens", () => {
        expect(openStateAt({ zone: "UTC", windows: [] }, closed)).toEqual({
            open: false,
            opensAt: null,
        });
    });
});
