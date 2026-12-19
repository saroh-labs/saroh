/**
 * Website chat (WA13, DEC-306 U12) against a real Postgres: a visitor
 * starts a chat on a published site, writes and reads it with their token;
 * the chat lands in the inbox as WEBCHAT, a team reply reaches the
 * visitor's list, and templates are refused. A forged token, a token for
 * another site, or another business's conversation is a 404; so is the
 * chat switched off, Messages off, or a site never published. Past the
 * limits a 429; a demo business keeps nothing. Under `TEST_RLS=on` the
 * services run in the business's context.
 *
 * Runs in the integration project (TEST_DATABASE_URL).
 */
import { HttpException } from "@nestjs/common";
import { prisma } from "@saroh/database";

import type { OrganizationContext } from "../../../common/types/organization-context";
import { FlagKey } from "../../feature-flags/flags";
import { FixedWindowRateLimiter } from "../../rate-limits/fixed-window";
import { siteCodeSecret } from "../../site-accounts/site-secrets";
import { InboxService } from "../inbox/inbox.service";
import { FakeWaGraph } from "../meta/fake-wa-graph";
import { UNANSWERED_ALERT_TYPE } from "../routing/unanswered-alert.job";
import { WhatsAppConnectService } from "../whatsapp/connect.service";
import { signVisitorToken } from "./webchat";
import { WebchatService } from "./webchat.service";

let n = 0;
const uniq = (p: string) => `${p}-${process.pid}-${++n}`;

const graph = new FakeWaGraph();
const inbox = new InboxService(graph);
const chat = () => new WebchatService();

/** Messages' rollout and Website chat's own release switch, on for one business. */
async function switchOn(
    organizationId: string,
    key: FlagKey,
    enabled = true,
): Promise<void> {
    await prisma.featureFlag.upsert({
        where: { key },
        create: { key, enabledByDefault: false },
        update: {},
    });
    await prisma.featureFlagOverride.upsert({
        where: { flagKey_organizationId: { flagKey: key, organizationId } },
        create: { flagKey: key, organizationId, enabled },
        update: { enabled },
    });
}

async function rolloutOn(organizationId: string) {
    await switchOn(organizationId, FlagKey.MODULE_MESSAGES);
    await switchOn(organizationId, FlagKey.MESSAGES_WEBCHAT);
}

/** A business with Messages on, a published site and, unless told, chat on. */
async function business(
    opts: { chatOn?: boolean; published?: boolean; demo?: boolean } = {},
) {
    const org = await prisma.organization.create({
        data: {
            name: "Prana Yoga Studio",
            slug: uniq("webchat"),
            isDemo: opts.demo ?? false,
        },
    });
    const owner = await prisma.user.create({
        data: { email: `${uniq("owner")}@example.com`, name: "Akash Rao" },
    });
    await prisma.membership.create({
        data: { organizationId: org.id, userId: owner.id, role: "OWNER" },
    });
    await prisma.organizationModule.create({
        data: {
            organizationId: org.id,
            moduleKey: "MESSAGES",
            status: "ENABLED",
        },
    });
    await rolloutOn(org.id);
    const site = await prisma.site.create({
        data: {
            organizationId: org.id,
            name: "Prana",
            slug: uniq("site"),
            subdomain: uniq("prana"),
        },
    });
    if (opts.published !== false) {
        const pub = await prisma.publication.create({
            data: {
                siteId: site.id,
                organizationId: org.id,
                snapshot: { pages: [] },
                templateId: "blank",
                templateVersion: 1,
            },
        });
        await prisma.site.update({
            where: { id: site.id },
            data: { currentPublicationId: pub.id },
        });
    }
    const ctx: OrganizationContext = {
        organizationId: org.id,
        userId: owner.id,
        role: "OWNER",
    };
    await chat().save(ctx, {
        on: opts.chatOn ?? true,
        greeting: "Hi! How can we help?",
        askName: true,
        askContact: true,
        offerWhatsApp: true,
    });
    return { ctx, orgId: org.id, siteId: site.id };
}

async function status(p: Promise<unknown>): Promise<number> {
    try {
        await p;
        return 200;
    } catch (e) {
        if (e instanceof HttpException) return e.getStatus();
        throw e;
    }
}

describe("website chat", () => {
    it("starts, sends and lists; the inbox shows it and a team reply reaches the visitor", async () => {
        const b = await business();
        const svc = chat();
        const cfg = await svc.config(b.siteId, "v1");
        expect(cfg).toMatchObject({
            business: "Prana Yoga Studio",
            greeting: "Hi! How can we help?",
            askName: true,
            askContact: true,
            whatsapp: null,
        });

        const started = await svc.start(
            b.siteId,
            {
                body: "Do you have a class at 7?",
                name: "Meera",
                contact: "Meera@Example.com",
            },
            "v1",
        );
        expect(started.messages.map((m) => [m.from, m.body])).toEqual([
            ["visitor", "Do you have a class at 7?"],
        ]);
        const sent = await svc.send(
            b.siteId,
            started.token,
            "<b>Two</b> of us",
            "v1",
        );
        expect(sent.at(-1)?.body).toBe("<b>Two</b> of us");

        const page = await inbox.list(b.ctx, {});
        const row = page.rows.find((r) => r.kind === "WEBCHAT");
        expect(row).toMatchObject({
            name: "Meera",
            contactId: null,
            windowClosesAt: null,
            unread: true,
        });
        const only = await inbox.list(b.ctx, { channel: "WEBCHAT" });
        expect(only.rows.map((r) => r.kind)).toEqual(["WEBCHAT"]);
        expect((await inbox.list(b.ctx, { channel: "WHATSAPP" })).rows).toEqual(
            [],
        );

        const id = row!.id;
        const view = await inbox.conversation(b.ctx, id);
        expect(view).toMatchObject({
            channel: "WEBCHAT",
            email: "meera@example.com",
            windowClosesAt: null,
        });
        await inbox.addNote(b.ctx, id, { body: "Regular on Tuesdays" });
        const reply = await inbox.sendText(b.ctx, id, {
            body: "Yes, 7 am and 7 pm.",
        });
        expect(reply.status).toBe("SENT");
        expect(
            await prisma.job.count({
                where: { organizationId: b.orgId, type: "messages.send" },
            }),
        ).toBe(0);
        expect(
            await status(
                inbox.sendTemplate(b.ctx, id, { templateId: "tpl_1" }),
            ),
        ).toBe(409);

        const all = await svc.list(b.siteId, started.token, undefined, "v1");
        expect(all.map((m) => m.from)).toEqual([
            "visitor",
            "visitor",
            "business",
        ]);
        // The team's note never reaches the visitor.
        expect(all.some((m) => m.body === "Regular on Tuesdays")).toBe(false);
        const since = await svc.list(b.siteId, started.token, all[1].id, "v1");
        expect(since.map((m) => m.body)).toEqual(["Yes, 7 am and 7 pm."]);
    });

    it("tells message.received for each visitor message (U11)", async () => {
        const b = await business();
        await prisma.webhookEndpoint.create({
            data: {
                organizationId: b.orgId,
                createdByUserId: b.ctx.userId,
                url: "https://hooks.example.com/saroh",
                events: ["message.received"],
                secretCiphertext: "x",
                secretIv: "x",
                secretAuthTag: "x",
            },
        });
        const svc = chat();
        const started = await svc.start(
            b.siteId,
            { body: "Hello", name: "Meera", contact: "meera@example.com" },
            "v-hook",
        );
        await svc.send(b.siteId, started.token, "Still there?", "v-hook");
        const told = await prisma.webhookDelivery.findMany({
            where: { organizationId: b.orgId, event: "message.received" },
        });
        expect(told).toHaveLength(2);
    });

    it("refuses a forged token, another site's, and another business's conversation", async () => {
        const a = await business();
        const b = await business();
        const svc = chat();
        const mine = await svc.start(a.siteId, { body: "Hello" }, "v2");
        const theirs = await svc.start(b.siteId, { body: "Hi" }, "v3");

        expect(
            await status(svc.list(a.siteId, "v1.abcdefgh.x", undefined, "v2")),
        ).toBe(404);
        expect(
            await status(svc.list(a.siteId, undefined, undefined, "v2")),
        ).toBe(404);
        // B's token on A's site.
        expect(
            await status(svc.list(a.siteId, theirs.token, undefined, "v2")),
        ).toBe(404);
        expect(await status(svc.send(a.siteId, theirs.token, "x", "v2"))).toBe(
            404,
        );
        // A validly signed token for A's site naming B's conversation.
        const theirId = (
            await prisma.conversation.findFirstOrThrow({
                where: { organizationId: b.orgId },
                select: { id: true },
            })
        ).id;
        const crossed = signVisitorToken(siteCodeSecret(), a.siteId, theirId);
        expect(await status(svc.list(a.siteId, crossed, undefined, "v2"))).toBe(
            404,
        );
        expect(await status(svc.send(a.siteId, crossed, "x", "v2"))).toBe(404);
        // And B's inbox never sees A's chat.
        const bRows = (await inbox.list(b.ctx, {})).rows;
        expect(bRows).toHaveLength(1);
        expect(
            await status(
                inbox.conversation(
                    b.ctx,
                    (await inbox.list(a.ctx, {})).rows[0].id,
                ),
            ),
        ).toBe(404);
        expect(mine.token).not.toBe(theirs.token);
    });

    it("is a 404 while the chat is off, Messages is off, or the site isn't published", async () => {
        const off = await business({ chatOn: false });
        expect(await status(chat().config(off.siteId, "v4"))).toBe(404);
        expect(
            await status(chat().start(off.siteId, { body: "Hi" }, "v4")),
        ).toBe(404);

        const draft = await business({ published: false });
        expect(await status(chat().config(draft.siteId, "v4"))).toBe(404);

        const noModule = await business();
        await prisma.organizationModule.updateMany({
            where: { organizationId: noModule.orgId, moduleKey: "MESSAGES" },
            data: { status: "DISABLED" },
        });
        expect(await status(chat().config(noModule.siteId, "v4"))).toBe(404);

        // Turned off mid-chat: the visitor's token opens nothing.
        const b = await business();
        const started = await chat().start(b.siteId, { body: "Hi" }, "v5");
        await chat().save(b.ctx, {
            on: false,
            greeting: "Hi",
            askName: false,
            askContact: false,
            offerWhatsApp: false,
        });
        expect(
            await status(chat().list(b.siteId, started.token, undefined, "v5")),
        ).toBe(404);
    });

    it("limits starts per visitor and messages per chat", async () => {
        const b = await business();
        const svc = new WebchatService(
            new FixedWindowRateLimiter(1, 60_000),
            new FixedWindowRateLimiter(2, 60_000),
        );
        const started = await svc.start(b.siteId, { body: "Hi" }, "v6");
        expect(await status(svc.start(b.siteId, { body: "Again" }, "v6"))).toBe(
            429,
        );
        await svc.send(b.siteId, started.token, "one", "v7");
        await svc.send(b.siteId, started.token, "two", "v8");
        // A new address doesn't reset the chat's own limit.
        expect(
            await status(svc.send(b.siteId, started.token, "three", "v9")),
        ).toBe(429);
    });

    it("caps new chats per site, whichever address starts them", async () => {
        const b = await business();
        const svc = new WebchatService(
            undefined,
            undefined,
            undefined,
            undefined,
            new FixedWindowRateLimiter(1, 60_000),
        );
        await svc.start(b.siteId, { body: "Hi" }, "v20");
        expect(await status(svc.start(b.siteId, { body: "Hi" }, "v21"))).toBe(
            429,
        );
    });

    it("routes a new chat in turn and queues the unanswered alert (U10)", async () => {
        const b = await business();
        await prisma.messagesSettings.create({
            data: { organizationId: b.orgId, assignMode: "ROTATION" },
        });
        await chat().start(b.siteId, { body: "Hi" }, "v11");
        const c = await prisma.conversation.findFirstOrThrow({
            where: { organizationId: b.orgId },
        });
        expect(c.assigneeUserId).toBe(b.ctx.userId);
        expect(
            await prisma.job.count({
                where: {
                    organizationId: b.orgId,
                    type: UNANSWERED_ALERT_TYPE,
                },
            }),
        ).toBe(1);
    });

    it("keeps nothing for a demo business", async () => {
        const b = await business({ demo: true });
        expect(
            await status(chat().start(b.siteId, { body: "Hi" }, "v10")),
        ).toBe(403);
        expect(
            await prisma.conversation.count({
                where: { organizationId: b.orgId },
            }),
        ).toBe(0);
    });

    it("shows on Channels with its words", async () => {
        const b = await business();
        const view = await new WhatsAppConnectService(graph).channels(b.ctx);
        expect(view.webchat).toMatchObject({
            on: true,
            greeting: "Hi! How can we help?",
        });
    });

    it("is hidden everywhere while its release switch is off", async () => {
        const b = await business();
        await switchOn(b.orgId, FlagKey.MESSAGES_WEBCHAT, false);
        expect(await status(chat().config(b.siteId, "v30"))).toBe(404);
        expect(
            await status(chat().start(b.siteId, { body: "Hi" }, "v30")),
        ).toBe(404);
        expect(await status(chat().view(b.ctx))).toBe(404);
        const view = await new WhatsAppConnectService(graph).channels(b.ctx);
        expect(view.webchat).toBeNull();
    });
});
