/**
 * An AI app's write is a draft the person confirms (DEC-308), end to end
 * against a real Postgres: `/mcp` served on a loopback port as in
 * `mcp.controller.db.spec.ts`, with `AppDrafts` lent to the registry. A
 * stand-in write that renames the website is read by its own preview, as
 * the board actions are, so nothing here needs their services.
 *
 * better-auth is ESM, which ts-jest can't load: the guard's imports are
 * stood in for.
 */
jest.mock("../../../common/auth/auth", () => ({ authFor: jest.fn() }));
jest.mock("@saroh/auth", () => ({
    MCP_IDLE_SECONDS: 90 * 24 * 60 * 60,
    mcpAddressesOf: jest.fn(),
    verifyMcpAccessToken: jest.fn(),
}));

import { randomBytes } from "node:crypto";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

import { HttpException } from "@nestjs/common";
import { MCP_APP_MIME, MCP_CARDS_URI } from "@saroh/api-contract";
import { prisma } from "@saroh/database";
import { z } from "zod";

import type { OrganizationContext } from "../../../common/types/organization-context";
import { env } from "../../../env";
import type { ApiKeyGuard } from "../../api-keys/api-key.guard";
import { AuditService } from "../../audit/audit.service";
import type { FeatureFlagService } from "../../feature-flags/feature-flags.service";
import { McpActivityService } from "../../mcp/activity.service";
import { actionsForScopes, NEVER_FOR_AI } from "../../mcp/ai-apps";
import type { McpConnection, McpRequest } from "../../mcp/mcp-auth.guard";
import { McpAuthGuard } from "../../mcp/mcp-auth.guard";
import { McpController } from "../../mcp/mcp.controller";
import type { McpCall } from "../../mcp/tool-registry";
import { defineTool, McpToolRegistry } from "../../mcp/tool-registry";
import { CoreTools } from "../../mcp/tools/core.tools";
import { tellTeam } from "../../notifications/team-alert.handler";
import type { TeamAlertPayload } from "../../notifications/team-alerts";
import type { OrgAction } from "../../organizations/organization-actions";
import { OrganizationContextService } from "../../organizations/organization-context.service";
import type { CapsService } from "../../rate-limits/caps";
import { LimitsService } from "../../rate-limits/limits.service";
import { AppDrafts } from "./app-drafts";
import { DraftsService } from "./drafts.service";

const tag = `${process.pid}x${Date.now() % 100000}`;
let seq = 0;
const uniq = (label: string) => `${label}-${tag}-${++seq}`;

const activity = new McpActivityService(new AuditService());
const registry = new McpToolRegistry(activity);
const drafts = new DraftsService(
    registry,
    {} as never,
    {} as never,
    {} as never,
    activity,
    {} as never,
);
const flags = { isEnabled: jest.fn(async () => true) };
const controller = new McpController(
    registry,
    { rpm: jest.fn(async () => 1000) } as unknown as CapsService,
    new LimitsService(null),
    new McpAuthGuard(
        new OrganizationContextService(),
        {} as ApiKeyGuard,
        flags as unknown as FeatureFlagService,
    ),
);

const run = jest.fn();
registry.register(
    defineTool({
        name: "rename_site",
        title: "Rename a site",
        description: "Use this when the person renames their website.",
        contract: {
            input: z.object({ site_id: z.string(), name: z.string() }).strict(),
            output: z.object({ site_id: z.string() }),
        },
        capability: "site:update",
        hints: {
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
        },
        draft: {
            kind: "booking",
            note: "Customers see the new name.",
            doneWords: "Renamed.",
            madeOf: (data) => `made:${String(data.site_id)}`,
            async preview({ site_id, name }, { ctx }) {
                const site = await prisma.site.findFirstOrThrow({
                    where: { id: site_id, organizationId: ctx.organizationId },
                    select: { name: true },
                });
                return {
                    name: site.name,
                    targetId: site_id,
                    note: "This one's own note.",
                    action: "edit",
                    fields: [
                        {
                            field: "name",
                            label: "Name",
                            old: site.name,
                            new: name,
                        },
                    ],
                };
            },
        },
        async run({ site_id, name }, call: McpCall) {
            run(site_id);
            await prisma.site.updateMany({
                where: { id: site_id, organizationId: call.ctx.organizationId },
                data: { name },
            });
            return { text: `Renamed site ${site_id}.`, data: { site_id } };
        },
    }),
);
new CoreTools(registry).onModuleInit();
new AppDrafts(registry, drafts).onModuleInit();

let server: Server;
let base: string;
let current: { ctx: OrganizationContext; connection: McpConnection };

// Drafts are sealed with Ask AI's text key.
const mutableEnv = env as { AI_TEXT_ENC_KEY?: string };
const keyBefore = mutableEnv.AI_TEXT_ENC_KEY;

beforeAll(async () => {
    mutableEnv.AI_TEXT_ENC_KEY = randomBytes(32).toString("base64");
    server = createServer((req, res) => void serve(req, res));
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp`;
});
afterAll(async () => {
    mutableEnv.AI_TEXT_ENC_KEY = keyBefore;
    await new Promise((r) => server.close(r));
});
beforeEach(() => run.mockClear());

async function serve(req: IncomingMessage, res: ServerResponse) {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const raw = Buffer.concat(chunks).toString();
    const r = req as unknown as McpRequest;
    (r as { body?: unknown }).body = raw ? JSON.parse(raw) : undefined;
    r.mcpConnection = current.connection;
    try {
        await controller.serve(r, res as never);
    } catch (error) {
        const status = error instanceof HttpException ? error.getStatus() : 500;
        res.writeHead(status, { "content-type": "application/json" });
        res.end(JSON.stringify({ status }));
    }
}

interface Answer {
    tools?: {
        name: string;
        outputSchema?: unknown;
        _meta?: { ui?: { resourceUri?: string; visibility?: string[] } };
    }[];
    contents?: { uri: string; mimeType: string; text: string }[];
    content?: { type: string; text: string }[];
    structuredContent?: Record<string, unknown>;
    _meta?: Record<
        string,
        { card: { kind: string; data: Record<string, unknown> } }
    >;
    isError?: boolean;
}

let id = 0;
async function rpc(method: string, params: Record<string, unknown> = {}) {
    const res = await fetch(base, {
        method: "POST",
        headers: {
            "content-type": "application/json",
            accept: "application/json, text/event-stream",
            "mcp-protocol-version": "2025-11-25",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }),
    });
    const text = await res.text();
    const data = text.startsWith("{")
        ? text
        : text
              .split("\n")
              .filter((l) => l.startsWith("data:"))
              .map((l) => l.slice(5))
              .join("");
    return (JSON.parse(data) as { result: Answer }).result;
}
const callTool = (name: string, args: Record<string, unknown> = {}) =>
    rpc("tools/call", { name, arguments: args });
const textOf = (a: Answer) => a.content?.map((c) => c.text).join("\n") ?? "";

type Role = "OWNER" | "ADMIN" | "MEMBER" | "REVIEWER";

async function business() {
    const org = await prisma.organization.create({
        data: { name: uniq("Rye Bakery"), slug: uniq("rye") },
    });
    const site = await prisma.site.create({
        data: { organizationId: org.id, name: "Main site", slug: uniq("main") },
    });
    return { org, site };
}

async function person(orgId: string, role: Role) {
    const user = await prisma.user.create({
        data: { email: `${uniq("p")}@example.com`, name: `Meera ${role}` },
    });
    await prisma.membership.create({
        data: { organizationId: orgId, userId: user.id, role },
    });
    return user;
}

/** Connects `userId` as Claude would, with the person's live role narrowed by the scopes. */
async function connect(
    orgId: string,
    userId: string,
    scopes = ["saroh:read", "saroh:write"],
    grant = uniq("grant"),
) {
    const live = await new OrganizationContextService().resolve(userId, orgId);
    const granted = actionsForScopes(scopes);
    const actions = new Set<OrgAction>(
        [...(live.actions ?? [])].filter(
            (a) => granted.has(a) && !NEVER_FOR_AI.has(a),
        ),
    );
    current = {
        ctx: { ...live, actions },
        connection: {
            kind: "oauth",
            id: grant,
            clientId: "https://claude.ai/oauth/mcp-oauth-client-metadata",
            clientName: "Claude",
            scopes,
            userId,
            businesses: [orgId],
        },
    };
    return grant;
}

async function draftRename(siteId: string, name = "Rye & Co") {
    const answer = await callTool("rename_site", { site_id: siteId, name });
    const card = answer._meta?.["saroh/card"]?.card;
    return { answer, draftId: (card?.data.draftId as string) ?? "" };
}

describe("an AI app's write is a draft (DEC-308)", () => {
    it("Confirm is marked destructive, so hosts ask, and idempotent: a second runs nothing", () => {
        expect(registry.get("confirm_change")?.hints).toMatchObject({
            destructiveHint: true,
            idempotentHint: true,
        });
    });

    it("lists the write on Saroh's card, without an output schema, and confirm_change for the card only", async () => {
        const { org } = await business();
        const owner = await person(org.id, "OWNER");
        await connect(org.id, owner.id);
        const { tools = [] } = await rpc("tools/list");
        const rename = tools.find((t) => t.name === "rename_site");
        expect(rename?._meta?.ui?.resourceUri).toBe(MCP_CARDS_URI);
        expect(rename?.outputSchema).toBeUndefined();
        const confirm = tools.find((t) => t.name === "confirm_change");
        expect(confirm?._meta?.ui?.visibility).toEqual(["app"]);

        const read = await rpc("resources/read", { uri: MCP_CARDS_URI });
        expect(read.contents?.[0]).toMatchObject({
            uri: MCP_CARDS_URI,
            mimeType: MCP_APP_MIME,
        });
        expect(read.contents?.[0]?.text).toMatch(/^<!DOCTYPE html>/);
    });

    it.each<Role>(["OWNER", "ADMIN"])(
        "%s: drafts, saves nothing, then Confirm saves once and again changes nothing",
        async (role) => {
            const { org, site } = await business();
            const who = await person(org.id, role);
            await connect(org.id, who.id);

            const { answer, draftId } = await draftRename(site.id);
            expect(answer.isError).toBeFalsy();
            expect(draftId).not.toBe("");
            // The text fallback: the change, and the two steps.
            expect(textOf(answer)).toContain("Nothing is saved yet");
            expect(textOf(answer)).toContain('"Main site" → "Rye & Co"');
            expect(textOf(answer)).toContain('reply "confirm"');
            expect(textOf(answer)).toContain(
                `confirm_change with draft_id ${draftId}`,
            );
            expect(answer.structuredContent).toEqual({
                draft_id: draftId,
                status: "drafted",
            });
            expect(run).not.toHaveBeenCalled();
            expect(
                (
                    await prisma.site.findUniqueOrThrow({
                        where: { id: site.id },
                    })
                ).name,
            ).toBe("Main site");

            const first = await callTool("confirm_change", {
                draft_id: draftId,
            });
            expect(first.isError).toBeFalsy();
            expect(first.structuredContent).toMatchObject({ outcome: "done" });
            expect(first._meta?.["saroh/card"]?.card.kind).toBe("result");
            // The card then opens what the write made, and kept its own note.
            expect(first._meta?.["saroh/card"]?.card.data).toMatchObject({
                card: {
                    targetId: `made:${site.id}`,
                    note: "This one's own note.",
                },
            });
            expect(
                (
                    await prisma.site.findUniqueOrThrow({
                        where: { id: site.id },
                    })
                ).name,
            ).toBe("Rye & Co");

            const again = await callTool("confirm_change", {
                draft_id: draftId,
            });
            expect(again.structuredContent).toMatchObject({
                outcome: "done",
            });
            expect(textOf(again)).toContain("already saved");
            expect(run).toHaveBeenCalledTimes(1);
        },
    );

    it.each<Role>(["MEMBER", "REVIEWER"])(
        "%s: refused before any draft, and confirm_change can't reach someone else's",
        async (role) => {
            const { org, site } = await business();
            const owner = await person(org.id, "OWNER");
            const grant = await connect(org.id, owner.id);
            const { draftId } = await draftRename(site.id);

            const who = await person(org.id, role);
            await connect(org.id, who.id);
            const refused = await callTool("rename_site", {
                site_id: site.id,
                name: "Theirs",
            });
            expect(refused.isError).toBe(true);
            expect(textOf(refused)).toMatch(/may not use rename_site/);
            expect(
                await prisma.askAiDraft.count({
                    where: { organizationId: org.id, userId: who.id },
                }),
            ).toBe(0);

            // The owner's draft, from another person's connection: not theirs.
            const theirs = await callTool("confirm_change", {
                draft_id: draftId,
            });
            expect(theirs.isError).toBe(true);
            expect(run).not.toHaveBeenCalled();
            // Nor from another of the owner's own connections.
            await connect(org.id, owner.id, undefined, `${grant}-other`);
            expect(
                (await callTool("confirm_change", { draft_id: draftId }))
                    .isError,
            ).toBe(true);
            expect(run).not.toHaveBeenCalled();
        },
    );

    it("re-checks the role on Confirm: a downgrade since the draft saves nothing", async () => {
        const { org, site } = await business();
        const admin = await person(org.id, "ADMIN");
        const grant = await connect(org.id, admin.id);
        const { draftId } = await draftRename(site.id);
        await prisma.membership.updateMany({
            where: { organizationId: org.id, userId: admin.id },
            data: { role: "MEMBER" },
        });
        await connect(org.id, admin.id, undefined, grant);
        const answer = await callTool("confirm_change", { draft_id: draftId });
        expect(answer.structuredContent).toMatchObject({ outcome: "refused" });
        expect(run).not.toHaveBeenCalled();
    });

    it("re-checks the connection's scope: read-only can't draft or confirm", async () => {
        const { org, site } = await business();
        const owner = await person(org.id, "OWNER");
        const grant = await connect(org.id, owner.id);
        const { draftId } = await draftRename(site.id);
        await connect(org.id, owner.id, ["saroh:read"], grant);
        expect(
            (await callTool("rename_site", { site_id: site.id, name: "x" }))
                .isError,
        ).toBe(true);
        const answer = await callTool("confirm_change", { draft_id: draftId });
        expect(answer.structuredContent).toMatchObject({ outcome: "refused" });
        expect(run).not.toHaveBeenCalled();
    });

    it("refuses on Confirm when the record changed since the card was drawn", async () => {
        const { org, site } = await business();
        const owner = await person(org.id, "OWNER");
        await connect(org.id, owner.id);
        const { draftId } = await draftRename(site.id);
        await prisma.site.update({
            where: { id: site.id },
            data: { name: "Renamed in the app" },
        });
        const answer = await callTool("confirm_change", { draft_id: draftId });
        expect(answer.structuredContent).toMatchObject({ outcome: "refused" });
        expect(textOf(answer)).toMatch(/changed since/);
        expect(run).not.toHaveBeenCalled();
    });

    it("tells the owners and whoever connected it, once a day per connection", async () => {
        const { org, site } = await business();
        const owner = await person(org.id, "OWNER");
        const admin = await person(org.id, "ADMIN");
        await connect(org.id, admin.id);
        for (const name of ["One", "Two"]) {
            const { draftId } = await draftRename(site.id, name);
            await callTool("confirm_change", { draft_id: draftId });
        }
        const jobs = await prisma.job.findMany({
            where: { organizationId: org.id, type: "team.alert" },
            orderBy: { createdAt: "asc" },
        });
        const told = jobs.filter(
            (j) => (j.payload as { event?: string }).event === "ai",
        );
        expect(told).toHaveLength(2);
        expect(told[0].payload).toMatchObject({ did: "Renamed a site" });

        const first = await prisma.$transaction((tx) =>
            tellTeam(tx, org.id, told[0].payload as TeamAlertPayload),
        );
        expect(first.told).toBe(true);
        expect(first.emails.map((e) => e.userId).sort()).toEqual(
            [owner.id, admin.id].sort(),
        );
        expect(JSON.stringify(first.emails[0].mail)).toContain(
            "Claude made a change",
        );
        const second = await prisma.$transaction((tx) =>
            tellTeam(tx, org.id, told[1].payload as TeamAlertPayload),
        );
        expect(second.told).toBe(false);
        const bell = await prisma.notification.findMany({
            where: { organizationId: org.id, type: "ai.change" },
        });
        expect(bell).toHaveLength(1);

        // The day told (claimed), a later change queues no alert at all.
        const { draftId } = await draftRename(site.id, "Three");
        await callTool("confirm_change", { draft_id: draftId });
        const after = await prisma.job.findMany({
            where: { organizationId: org.id, type: "team.alert" },
        });
        expect(
            after.filter(
                (j) => (j.payload as { event?: string }).event === "ai",
            ),
        ).toHaveLength(2);
    });
});
