/**
 * DEC-308 as amended 20 Dec, against a real Postgres: from Claude or
 * ChatGPT a team invite and a website change are drafts the person
 * confirms. Nothing is saved, invited or written to the site's draft until
 * `confirm_change`, which re-checks the role and the connection's scope,
 * refuses a page that changed since, and saves once. Each call goes the way
 * `/mcp` sends it (the registry's AI-app path). Runs in the integration
 * project (TEST_DATABASE_URL).
 */
jest.mock("../../../common/email", () => ({
    sendOrganizationInvitationEmail: jest.fn().mockResolvedValue(undefined),
}));

import { randomBytes } from "node:crypto";

import { prisma } from "@saroh/database";
import { createMemoryStorage } from "@saroh/object-storage";

import { sendOrganizationInvitationEmail } from "../../../common/email";
import { env } from "../../../env";
import { AuditService } from "../../audit/audit.service";
import type { EntitlementService } from "../../billing/entitlement.service";
import { McpActivityService } from "../../mcp/activity.service";
import { actionsForScopes, NEVER_FOR_AI } from "../../mcp/ai-apps";
import { RestorePointService } from "../../mcp/restore-point.service";
import type { McpCall, McpCallResult } from "../../mcp/tool-registry";
import { McpToolRegistry } from "../../mcp/tool-registry";
import type { ActionTools } from "../../mcp/tools/actions.tools";
import { actionTools } from "../../mcp/tools/actions.tools";
import { siteTools } from "../../mcp/tools/site.tools";
import { MediaService } from "../../media/media.service";
import { mediaStorages } from "../../media/object-storage.provider";
import type { OrgAction } from "../../organizations/organization-actions";
import { OrganizationContextService } from "../../organizations/organization-context.service";
import { OrganizationMembersService } from "../../organizations/organization-members.service";
import { SitePreviewLinksService } from "../../sites/site-preview-links.service";
import { SitesService } from "../../sites/sites.service";
import { AppDrafts } from "./app-drafts";
import { DraftsService } from "./drafts.service";

const tag = `${process.pid}x${Date.now() % 100000}`;
let seq = 0;
const uniq = (label: string) => `${label}-${tag}-${++seq}`;

const queue = { enqueue: jest.fn() };
const sites = new SitesService({
    check: jest.fn().mockResolvedValue(true),
    can: jest.fn().mockResolvedValue(true),
    getEntitlements: jest.fn(),
} as unknown as EntitlementService);
const activity = new McpActivityService(new AuditService());
const registry = new McpToolRegistry(activity);
registry.register(
    ...siteTools({
        sites,
        previews: new SitePreviewLinksService(sites),
        media: new MediaService(mediaStorages(createMemoryStorage({}), null)),
        restorePoints: new RestorePointService(),
        queue,
    }),
    ...actionTools({
        members: new OrganizationMembersService(new AuditService()),
    } as unknown as ActionTools),
);
const drafts = new DraftsService(
    registry,
    {} as never,
    {} as never,
    {} as never,
    activity,
    {} as never,
);
new AppDrafts(registry, drafts).onModuleInit();

// Drafts are sealed with Ask AI's text key.
const mutableEnv = env as { AI_TEXT_ENC_KEY?: string };
const keyBefore = mutableEnv.AI_TEXT_ENC_KEY;
beforeAll(() => {
    mutableEnv.AI_TEXT_ENC_KEY = randomBytes(32).toString("base64");
});
afterAll(() => {
    mutableEnv.AI_TEXT_ENC_KEY = keyBefore;
});
beforeEach(() => jest.clearAllMocks());

type Answer = McpCallResult & {
    content: { text: string }[];
    structuredContent?: Record<string, unknown>;
    _meta?: Record<string, { card: { data: Record<string, unknown> } }>;
    isError?: boolean;
};

/** A call as an AI app makes it over `/mcp`: drafted where it writes. */
async function call(as: McpCall, name: string, args: Record<string, unknown>) {
    const tool = registry.get(name);
    if (!tool) throw new Error(`no tool ${name}`);
    const input = tool.contract.input.parse(args) as Record<string, unknown>;
    return (await registry["remote"](tool, input, as, null)) as Answer;
}
const textOf = (a: Answer) => a.content.map((c) => c.text).join("\n");
const draftIdOf = (a: Answer) =>
    (a._meta?.["saroh/card"]?.card.data.draftId as string | undefined) ?? "";
const confirm = (as: McpCall, draftId: string) =>
    call(as, "confirm_change", { draft_id: draftId });

type Role = "OWNER" | "ADMIN" | "MEMBER" | "REVIEWER" | "staff";

/** A business with a starter site; `staff` is a role it made, which may invite but not edit the website. */
async function business() {
    const org = await prisma.organization.create({
        data: { name: uniq("Rye Bakery"), slug: uniq("rye") },
    });
    await prisma.organizationRole.create({
        data: {
            organizationId: org.id,
            key: "staff",
            label: "Staff",
            actions: ["site:read", "member:read", "member:invite"],
        },
    });
    const owner = await prisma.user.create({
        data: { email: `${uniq("o")}@example.com`, name: "Asha" },
    });
    await prisma.membership.create({
        data: { organizationId: org.id, userId: owner.id, role: "OWNER" },
    });
    const ownerCtx = await new OrganizationContextService().resolve(
        owner.id,
        org.id,
    );
    const { siteId } = await sites.createFromTemplate(ownerCtx, {
        name: "Rye",
    });
    const home = await prisma.page.findFirstOrThrow({
        where: { siteId, isHome: true },
        select: { id: true, title: true },
    });
    return { org, owner, ownerCtx, siteId, home };
}

/** `role` connected as Claude, the live role narrowed by the scopes. */
async function connect(
    orgId: string,
    role: Role,
    scopes = ["saroh:read", "saroh:write"],
    userId?: string,
): Promise<McpCall> {
    if (!userId) {
        const user = await prisma.user.create({
            data: { email: `${uniq("p")}@example.com`, name: `Meera ${role}` },
        });
        await prisma.membership.create({
            data: { organizationId: orgId, userId: user.id, role },
        });
        userId = user.id;
    }
    const person = await new OrganizationContextService().resolve(
        userId,
        orgId,
    );
    const granted = actionsForScopes(scopes);
    return {
        ctx: {
            ...person,
            actions: new Set<OrgAction>(
                [...(person.actions ?? [])].filter(
                    (a) => granted.has(a) && !NEVER_FOR_AI.has(a),
                ),
            ),
        },
        connection: {
            kind: "oauth",
            id: `grant-${userId}`,
            clientId: "https://claude.ai/oauth/mcp-oauth-client-metadata",
            clientName: "Claude",
            scopes,
            userId,
            businesses: [orgId],
        },
    };
}

const invitations = (orgId: string) =>
    prisma.organizationInvitation.findMany({
        where: { organizationId: orgId },
        select: { email: true, role: true, status: true },
    });

const heroOf = async (pageId: string) => {
    const version = await prisma.pageVersion.findFirstOrThrow({
        where: { pageId, status: "DRAFT" },
        orderBy: { createdAt: "desc" },
        select: {
            sections: {
                orderBy: { order: "asc" },
                select: { key: true, type: true, content: true },
            },
        },
    });
    return version.sections[0];
};

describe("a team invite from an AI app (DEC-308, amended 20 and 22 Dec)", () => {
    const members = new OrganizationMembersService(new AuditService());
    const personOf = (as: McpCall) =>
        new OrganizationContextService().resolve(
            as.ctx.userId,
            as.ctx.organizationId,
        );
    const statusOf = async (id: string) =>
        (await prisma.askAiDraft.findUniqueOrThrow({ where: { id } })).status;

    it.each<Role>(["OWNER", "ADMIN"])(
        "%s: confirm_change sends nothing; Send invite in Saroh does, and closes the draft once",
        async (role) => {
            const { org } = await business();
            const as = await connect(org.id, role);
            const email = `${uniq("priya")}@example.com`;

            const drafted = await call(as, "invite_team_member", { email });
            expect(drafted.isError).toBeFalsy();
            const id = draftIdOf(drafted);
            const link = `/settings/people?invite=${id}&business=${org.id}`;
            expect(textOf(drafted)).toContain("Nothing is sent yet");
            expect(textOf(drafted)).toContain('"Member"');
            expect(textOf(drafted)).toContain(link);
            expect(textOf(drafted)).not.toContain('reply "confirm"');
            expect(drafted._meta?.["saroh/card"]?.card.data.finishIn).toBe(
                link,
            );

            // The model calling Confirm itself sends nothing (owner, 22 Dec).
            for (let i = 0; i < 2; i++) {
                const answer = await confirm(as, id);
                expect(answer.structuredContent).toMatchObject({
                    outcome: "refused",
                    words: expect.stringContaining(
                        "Finish this invite in Saroh",
                    ),
                });
                expect(textOf(answer)).toContain(link);
            }
            expect(await invitations(org.id)).toEqual([]);
            expect(sendOrganizationInvitationEmail).not.toHaveBeenCalled();
            expect(await statusOf(id)).toBe("DRAFTED");

            // Team reads it, and reading marks nothing.
            const person = await personOf(as);
            expect(await drafts.appInvite(person, id)).toMatchObject({
                email,
                role: "MEMBER",
            });
            expect(await statusOf(id)).toBe("DRAFTED");

            // Send invite goes through the normal members invite.
            const invited = await members.invite(person, {
                email,
                role: "MEMBER",
            });
            expect(sendOrganizationInvitationEmail).toHaveBeenCalledTimes(1);
            await expect(
                drafts.appInviteSent(person, id, {
                    invitationId: invited.id,
                }),
            ).resolves.toEqual({ closed: true });
            expect(await statusOf(id)).toBe("CONFIRMED");
            // Once: a second close, or a read, finds nothing waiting.
            await expect(
                drafts.appInviteSent(person, id, {
                    invitationId: invited.id,
                }),
            ).rejects.toMatchObject({ status: 404 });
            await expect(drafts.appInvite(person, id)).rejects.toMatchObject({
                status: 404,
            });
            const again = await confirm(as, id);
            expect(again.structuredContent).toMatchObject({
                outcome: "done",
                // Never whether its email left: Saroh can't vouch for it.
                words: `This was already saved. Invited ${email} as Member, from Team in Saroh.`,
            });
            expect(await invitations(org.id)).toEqual([
                { email, role: "MEMBER", status: "PENDING" },
            ]);
            expect(sendOrganizationInvitationEmail).toHaveBeenCalledTimes(1);
        },
    );

    it("Team's read is the drafter's own and waiting, else a 404; their own with a lesser role is told why", async () => {
        const { org } = await business();
        const as = await connect(org.id, "ADMIN");
        const draftOf = async () =>
            draftIdOf(
                await call(as, "invite_team_member", {
                    email: `${uniq("v")}@example.com`,
                }),
            );
        const id = await draftOf();
        const person = await personOf(as);
        const gone = (ctx: typeof person, draftId = id) =>
            expect(drafts.appInvite(ctx, draftId)).rejects.toMatchObject({
                status: 404,
            });

        // Another admin of the same business.
        const other = await personOf(await connect(org.id, "ADMIN"));
        await gone(other);
        // The same person in another business they belong to.
        const elsewhere = await business();
        await prisma.membership.create({
            data: {
                organizationId: elsewhere.org.id,
                userId: person.userId,
                role: "OWNER",
            },
        });
        await gone(
            await new OrganizationContextService().resolve(
                person.userId,
                elsewhere.org.id,
            ),
        );
        // Someone else's invitation doesn't close it.
        const theirs = await members.invite(other, {
            email: `${uniq("w")}@example.com`,
            role: "MEMBER",
        });
        await expect(
            drafts.appInviteSent(person, id, {
                invitationId: theirs.id,
            }),
        ).rejects.toMatchObject({ status: 404 });
        // Run out.
        const late = await draftOf();
        await prisma.askAiDraft.update({
            where: { id: late },
            data: { expiresAt: new Date(Date.now() - 1000) },
        });
        await gone(person, late);
        // No longer an Owner or Admin.
        await prisma.membership.updateMany({
            where: { organizationId: org.id, userId: person.userId },
            data: { role: "MEMBER" },
        });
        // Their own draft, so they're told why (never anyone else's).
        await expect(
            drafts.appInvite(await personOf(as), id),
        ).rejects.toMatchObject({
            status: 403,
            message: "Only an owner or admin can send this invite.",
        });
        expect(await statusOf(id)).toBe("DRAFTED");
    });

    it.each<Role>(["MEMBER", "REVIEWER", "staff"])(
        "%s: refused, nothing drafted or sent",
        async (role) => {
            const { org } = await business();
            const as = await connect(org.id, role);
            const answer = await call(as, "invite_team_member", {
                email: `${uniq("x")}@example.com`,
            });
            expect(answer.isError).toBe(true);
            // A made-up role that holds the invite power is still not an Owner or Admin.
            if (role === "staff") {
                expect(textOf(answer)).toContain("for the Owner or an Admin");
            }
            expect(
                await prisma.askAiDraft.count({
                    where: { organizationId: org.id, status: "DRAFTED" },
                }),
            ).toBe(0);
            expect(await invitations(org.id)).toEqual([]);
            expect(sendOrganizationInvitationEmail).not.toHaveBeenCalled();
        },
    );

    it("confirm_change never invites, whatever the role or scope", async () => {
        const { org } = await business();
        const admin = await connect(org.id, "ADMIN");
        const one = await call(admin, "invite_team_member", {
            email: `${uniq("a")}@example.com`,
        });
        const two = await call(admin, "invite_team_member", {
            email: `${uniq("b")}@example.com`,
        });
        const readOnly = await connect(
            org.id,
            "ADMIN",
            ["saroh:read"],
            admin.ctx.userId,
        );
        expect(
            (await confirm(readOnly, draftIdOf(one))).structuredContent,
        ).toMatchObject({ outcome: "refused" });
        await prisma.membership.updateMany({
            where: { organizationId: org.id, userId: admin.ctx.userId },
            data: { role: "MEMBER" },
        });
        const downgraded = await connect(
            org.id,
            "MEMBER",
            undefined,
            admin.ctx.userId,
        );
        expect(
            (await confirm(downgraded, draftIdOf(two))).structuredContent,
        ).toMatchObject({ outcome: "refused" });
        expect(await invitations(org.id)).toEqual([]);
    });
});

describe("a website change from an AI app (DEC-308, amended 20 Dec)", () => {
    it("a new website past the business's websites is refused on the card, nothing queued", async () => {
        const { org } = await business();
        const as = await connect(org.id, "OWNER");
        const answer = await call(as, "create_site_from_template", {
            name: "A second site",
        });
        expect(answer.isError).toBe(true);
        expect(textOf(answer)).toContain("already has its website");
        expect(
            await prisma.askAiDraft.count({
                where: { organizationId: org.id },
            }),
        ).toBe(0);
        expect(queue.enqueue).not.toHaveBeenCalled();
    });

    it.each<Role>(["OWNER", "ADMIN"])(
        "%s: a section's words wait for Confirm, then go to the draft once",
        async (role) => {
            const { org, siteId, home } = await business();
            const as = await connect(org.id, role);
            const hero = await heroOf(home.id);
            const drafted = await call(as, "edit_section", {
                site_id: siteId,
                page_id: home.id,
                section_key: hero.key,
                heading: "Fresh bread daily",
            });
            expect(drafted.isError).toBeFalsy();
            expect(textOf(drafted)).toContain("Nothing is saved yet");
            expect(textOf(drafted)).toContain('"Fresh bread daily"');
            expect(await heroOf(home.id)).toEqual(hero);

            const first = await confirm(as, draftIdOf(drafted));
            expect(first.structuredContent).toMatchObject({ outcome: "done" });
            expect(JSON.stringify((await heroOf(home.id)).content)).toContain(
                "Fresh bread daily",
            );
            const again = await confirm(as, draftIdOf(drafted));
            // The stored answer again, run nothing.
            expect(again.structuredContent).toMatchObject({
                outcome: "done",
                words: expect.stringMatching(/^This was already saved\./),
            });
        },
    );

    it.each<Role>(["OWNER", "ADMIN"])(
        "%s: a page's details show old and new, and save only on Confirm",
        async (role) => {
            const { org, siteId, home } = await business();
            const as = await connect(org.id, role);
            const drafted = await call(as, "update_page", {
                site_id: siteId,
                page_id: home.id,
                title: "Welcome to Rye",
            });
            expect(textOf(drafted)).toContain(
                `Title: ${JSON.stringify(home.title)} → "Welcome to Rye"`,
            );
            const before = await prisma.page.findUniqueOrThrow({
                where: { id: home.id },
            });
            expect(before.title).toBe(home.title);
            expect(
                await prisma.siteRestorePoint.count({ where: { siteId } }),
            ).toBe(0);

            await confirm(as, draftIdOf(drafted));
            expect(
                (
                    await prisma.page.findUniqueOrThrow({
                        where: { id: home.id },
                    })
                ).title,
            ).toBe("Welcome to Rye");
        },
    );

    it.each<Role>(["MEMBER", "REVIEWER", "staff"])(
        "%s: refused for a section or a page, nothing drafted",
        async (role) => {
            const { org, siteId, home } = await business();
            const as = await connect(org.id, role);
            const hero = await heroOf(home.id);
            for (const [name, args] of [
                [
                    "edit_section",
                    { section_key: hero.key, heading: "Not mine" },
                ],
                ["update_page", { title: "Not mine" }],
            ] as const) {
                const answer = await call(as, name, {
                    site_id: siteId,
                    page_id: home.id,
                    ...args,
                });
                expect(answer.isError).toBe(true);
            }
            expect(
                await prisma.askAiDraft.count({
                    where: { organizationId: org.id },
                }),
            ).toBe(0);
            expect(await heroOf(home.id)).toEqual(hero);
        },
    );

    it("refuses on Confirm when the page changed since the card", async () => {
        const { org, siteId, home, ownerCtx } = await business();
        const as = await connect(org.id, "OWNER", undefined, ownerCtx.userId);
        const drafted = await call(as, "update_page", {
            site_id: siteId,
            page_id: home.id,
            title: "From Claude",
        });
        await sites.updatePage(ownerCtx, siteId, home.id, {
            title: "Changed in the app",
        });
        const answer = await confirm(as, draftIdOf(drafted));
        expect(answer.structuredContent).toMatchObject({ outcome: "refused" });
        expect(textOf(answer)).toMatch(/changed since/);
        expect(
            (await prisma.page.findUniqueOrThrow({ where: { id: home.id } }))
                .title,
        ).toBe("Changed in the app");
    });

    it("adds a page, and removes a section, each only on Confirm", async () => {
        const { org, siteId, home } = await business();
        const as = await connect(org.id, "OWNER");
        const pages = () => prisma.page.count({ where: { siteId } });
        const count = await pages();
        const added = await call(as, "add_page", {
            site_id: siteId,
            title: "Our story",
            path: "/our-story",
        });
        expect(textOf(added)).toContain("Our story (/our-story)");
        expect(await pages()).toBe(count);
        await confirm(as, draftIdOf(added));
        expect(await pages()).toBe(count + 1);

        const hero = await heroOf(home.id);
        const removed = await call(as, "remove_section", {
            site_id: siteId,
            page_id: home.id,
            section_key: hero.key,
        });
        expect(removed.isError).toBeFalsy();
        expect(await heroOf(home.id)).toEqual(hero);
        const done = await confirm(as, draftIdOf(removed));
        expect(done.structuredContent).toMatchObject({ outcome: "done" });
        expect((await heroOf(home.id)).key).not.toBe(hero.key);
    });
});
