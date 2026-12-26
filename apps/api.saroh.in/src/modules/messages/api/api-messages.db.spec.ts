/**
 * `/v1/messages` and the message webhooks (DEC-306, U11) over HTTP against
 * a real Postgres: a template to a customer who said yes, free text only in
 * the window, the refusals, `Idempotency-Key`, a key's own business only,
 * its scope; and `message.received` / `message.status_changed` queued once.
 * Runs plain and with TEST_RLS=on.
 */
// better-auth is ESM, which ts-jest can't load; no session is read here.
jest.mock("../../../common/guards/better-auth.guard", () => ({
    BetterAuthGuard: class BetterAuthGuard {},
}));
jest.mock("@saroh/auth", () => ({ isTrustedOrigin: () => false }));

import { randomBytes } from "node:crypto";
import { request as httpRequest } from "node:http";

import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { messageView } from "@saroh/api-contract";
import { prisma, runInOrgContext } from "@saroh/database";

import { inboundText, statusOf } from "../../../../test/fixtures/meta/whatsapp";
import { encryptWithKey } from "../../../common/crypto";
import { AllExceptionsFilter } from "../../../common/filters/all-exceptions.filter";
import { OriginGuard } from "../../../common/guards/origin.guard";
import { IdempotencyService } from "../../../common/idempotency/idempotency.service";
import { OrgRlsInterceptor } from "../../../common/interceptors/org-rls.interceptor";
import { env } from "../../../env";
import { ApiKeysModule } from "../../api-keys/api-keys.module";
import {
    displayPrefix,
    mintToken,
    tokenDigest,
} from "../../api-keys/api-keys.service";
import { keyContextCache } from "../../api-keys/key-context.cache";
import { ModuleAvailabilityService } from "../../capabilities/module-availability.service";
import type { FeatureFlagService } from "../../feature-flags/feature-flags.service";
import { FeatureFlagService as Flags } from "../../feature-flags/feature-flags.service";
import { MessagesV1Controller } from "../../public-api/messages.v1.controller";
import { CapsService } from "../../rate-limits/caps";
import { LimitsService } from "../../rate-limits/limits.service";
import { channelTokenKey } from "../sealing";
import { MESSAGES_SEND_TYPE } from "../send/queue";
import { applyMessages } from "../webhook/messages-field";

const mutableEnv = env as { APIKEY_ENC_KEY?: string };
const before = { ...mutableEnv };
// Fixture cap: an obviously fake number, never a plan's.
const CAP = 10_000;
const BODY = "Hi {{1}}, see you at {{2}}";

let n = 0;
const uniq = (p: string) => `${p}-${process.pid}-${++n}`;
const phoneNo = () =>
    `+9198${String(Date.now() % 1e6).padStart(6, "0")}${String(++n % 100).padStart(2, "0")}`;

const flags = {
    isEnabled: jest.fn(() => Promise.resolve(true)),
} as unknown as FeatureFlagService;

let app: INestApplication;
let port: number;

beforeAll(async () => {
    mutableEnv.APIKEY_ENC_KEY = randomBytes(32).toString("base64");
    const moduleRef = await Test.createTestingModule({
        imports: [ApiKeysModule],
        controllers: [MessagesV1Controller],
        providers: [
            IdempotencyService,
            // Enforcement is dark here (MODULE_ENFORCEMENT unset): never asked.
            { provide: ModuleAvailabilityService, useValue: {} },
        ],
    })
        .overrideProvider(CapsService)
        .useValue({ rpm: () => Promise.resolve(CAP) })
        .overrideProvider(LimitsService)
        .useValue(new LimitsService(null))
        .overrideProvider(Flags)
        .useValue(flags)
        .compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.useGlobalGuards(new OriginGuard());
    app.useGlobalInterceptors(new OrgRlsInterceptor());
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.listen(0, "127.0.0.1");
    port = (app.getHttpServer().address() as { port: number }).port;
});

afterAll(async () => {
    await app?.close();
    Object.assign(mutableEnv, before);
});

beforeEach(() => keyContextCache.clear());

interface Answer {
    status: number;
    body: Record<string, unknown> & { error?: { code?: string } };
}

function call(
    token: string,
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
): Promise<Answer> {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    return new Promise((resolve, reject) => {
        const req = httpRequest(
            {
                host: "127.0.0.1",
                port,
                method,
                path,
                headers: {
                    authorization: `Bearer ${token}`,
                    ...(payload ? { "content-type": "application/json" } : {}),
                    ...headers,
                },
            },
            (res) => {
                let text = "";
                res.on("data", (c: Buffer) => (text += c.toString()));
                res.on("end", () =>
                    resolve({
                        status: res.statusCode ?? 0,
                        body: text ? JSON.parse(text) : {},
                    }),
                );
            },
        );
        req.on("error", reject);
        if (payload) req.write(payload);
        req.end();
    });
}

/** A business with a connected number, an approved template and a customer. */
async function business(opts: { consent?: "GRANTED" | "REVOKED" | null } = {}) {
    const org = await prisma.organization.create({
        data: { name: "Prana Yoga", slug: uniq("wa-api") },
    });
    const user = await prisma.user.create({
        data: { email: `${uniq("owner")}@example.com`, name: "Owner" },
    });
    await prisma.membership.create({
        data: { organizationId: org.id, userId: user.id, role: "OWNER" },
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
    await prisma.whatsAppTemplate.create({
        data: {
            organizationId: org.id,
            channelId: channel.id,
            name: "class_reminder",
            language: "en",
            category: "UTILITY",
            status: "APPROVED",
            components: [{ type: "BODY", text: BODY }],
        },
    });
    const phone = phoneNo();
    const contact = await prisma.contact.create({
        data: {
            organizationId: org.id,
            email: `${uniq("meera")}@example.com`,
            firstName: "Meera",
            phone,
        },
    });
    const consent = opts.consent === undefined ? "GRANTED" : opts.consent;
    if (consent) {
        await prisma.consent.create({
            data: {
                organizationId: org.id,
                contactId: contact.id,
                channel: "WHATSAPP",
                status: consent,
            },
        });
    }
    return {
        orgId: org.id,
        userId: user.id,
        channelId: channel.id,
        contactId: contact.id,
        phone,
    };
}

type Biz = Awaited<ReturnType<typeof business>>;

async function secretKey(
    b: Biz,
    scope = ["message:read", "message:write", "contact:read"],
) {
    const token = mintToken("SECRET");
    await prisma.apiKey.create({
        data: {
            organizationId: b.orgId,
            createdByUserId: b.userId,
            kind: "SECRET",
            edition: "INDIA",
            name: "Fixture key",
            prefix: displayPrefix(token),
            tokenDigest: tokenDigest(token),
            scope,
            allowedOrigins: [],
        },
    });
    return token;
}

const reminder = (b: Biz) => ({
    customerId: b.contactId,
    template: {
        name: "class_reminder",
        variables: { "1": "Meera", "2": "Morning flow" },
    },
});

const sendJobs = (orgId: string) =>
    prisma.job.findMany({
        where: { organizationId: orgId, type: MESSAGES_SEND_TYPE },
    });

describe("POST /v1/messages", () => {
    it("queues an approved template to a customer who said yes", async () => {
        const b = await business();
        const key = await secretKey(b);
        const made = await call(key, "POST", "/v1/messages", reminder(b));
        expect(made.status).toBe(201);
        expect(messageView.parse(made.body)).toEqual(made.body);
        expect(made.body).toMatchObject({
            channel: "whatsapp",
            direction: "out",
            kind: "template",
            status: "queued",
            customerId: b.contactId,
            phone: b.phone,
            template: { name: "class_reminder", language: "en" },
        });
        const row = await prisma.conversationMessage.findUniqueOrThrow({
            where: { id: String(made.body.id) },
        });
        expect(row).toMatchObject({ source: "API", status: "QUEUED" });
        expect(row.variables).toEqual([
            {
                type: "body",
                parameters: [
                    { type: "text", text: "Meera" },
                    { type: "text", text: "Morning flow" },
                ],
            },
        ]);
        const jobs = await sendJobs(b.orgId);
        expect(jobs.map((j) => j.payload)).toEqual([
            { conversationMessageId: made.body.id },
        ]);

        const read = await call(key, "GET", `/v1/messages/${row.id}`);
        expect(read.status).toBe(200);
        expect(read.body).toEqual(made.body);
    });

    it("refuses a template to someone who hasn't said yes", async () => {
        for (const consent of [null, "REVOKED"] as const) {
            const b = await business({ consent });
            const key = await secretKey(b);
            const res = await call(key, "POST", "/v1/messages", reminder(b));
            expect(res.status).toBe(422);
            expect(res.body.error?.code).toBe("unprocessable");
            expect(await sendJobs(b.orgId)).toEqual([]);
        }
        // A number with no customer has said yes to nothing.
        const b = await business();
        const key = await secretKey(b);
        const res = await call(key, "POST", "/v1/messages", {
            phone: phoneNo(),
            template: reminder(b).template,
        });
        expect(res.status).toBe(422);
    });

    it("refuses an unproven number someone else asked to stop", async () => {
        const b = await business();
        const key = await secretKey(b);
        await prisma.contact.create({
            data: {
                organizationId: b.orgId,
                email: `${uniq("stopped")}@example.com`,
                phone: b.phone,
                consents: {
                    create: {
                        organizationId: b.orgId,
                        channel: "WHATSAPP",
                        status: "REVOKED",
                    },
                },
            },
        });
        const res = await call(key, "POST", "/v1/messages", reminder(b));
        expect(res.status).toBe(422);
        expect(await sendJobs(b.orgId)).toEqual([]);
    });

    it("refuses a missing blank, an unknown one and an unknown template", async () => {
        const b = await business();
        const key = await secretKey(b);
        const missing = await call(key, "POST", "/v1/messages", {
            customerId: b.contactId,
            template: { name: "class_reminder", variables: { "1": "Meera" } },
        });
        expect(missing.status).toBe(400);
        const extra = await call(key, "POST", "/v1/messages", {
            customerId: b.contactId,
            template: {
                name: "class_reminder",
                variables: { "1": "a", "2": "b", "3": "c" },
            },
        });
        expect(extra.status).toBe(400);
        const unknown = await call(key, "POST", "/v1/messages", {
            customerId: b.contactId,
            template: { name: "nothing_here" },
        });
        expect(unknown.status).toBe(422);
        expect(await sendJobs(b.orgId)).toEqual([]);
    });

    it("sends free text only within 24 hours of the person's last message", async () => {
        const b = await business({ consent: null });
        const key = await secretKey(b);
        const text = { phone: b.phone, text: "Your mat is at the desk" };
        const shut = await call(key, "POST", "/v1/messages", text);
        expect(shut.status).toBe(422);

        // They wrote an hour ago: the window is open, no consent needed.
        await prisma.conversation.create({
            data: {
                organizationId: b.orgId,
                channelId: b.channelId,
                externalUserId: b.phone.slice(1),
                phone: b.phone,
                contactId: b.contactId,
                lastInboundAt: new Date(Date.now() - 60 * 60 * 1000),
                firstUnansweredAt: new Date(Date.now() - 60 * 60 * 1000),
            },
        });
        const open = await call(key, "POST", "/v1/messages", text);
        expect(open.status).toBe(201);
        expect(open.body).toMatchObject({
            kind: "text",
            status: "queued",
            text: "Your mat is at the desk",
            customerId: b.contactId,
        });
        expect(await sendJobs(b.orgId)).toHaveLength(1);
    });

    it("refuses free text inside the window to someone who said no", async () => {
        const b = await business({ consent: "REVOKED" });
        const key = await secretKey(b);
        await prisma.conversation.create({
            data: {
                organizationId: b.orgId,
                channelId: b.channelId,
                externalUserId: b.phone.slice(1),
                phone: b.phone,
                contactId: b.contactId,
                lastInboundAt: new Date(Date.now() - 60 * 60 * 1000),
            },
        });
        const res = await call(key, "POST", "/v1/messages", {
            customerId: b.contactId,
            text: "Your mat is at the desk",
        });
        expect(res.status).toBe(422);
        expect(await sendJobs(b.orgId)).toEqual([]);
    });

    it("sends to the customer's own number, never a chat from another number linked to them", async () => {
        const b = await business();
        const key = await secretKey(b);
        const other = phoneNo();
        // "Who is this?" linked a chat from another number to Meera.
        const elsewhere = await prisma.conversation.create({
            data: {
                organizationId: b.orgId,
                channelId: b.channelId,
                externalUserId: other.slice(1),
                phone: other,
                contactId: b.contactId,
                lastInboundAt: new Date(Date.now() - 60 * 60 * 1000),
            },
        });
        const text = await call(key, "POST", "/v1/messages", {
            customerId: b.contactId,
            text: "Your mat is at the desk",
        });
        expect(text.status).toBe(422);
        const made = await call(key, "POST", "/v1/messages", reminder(b));
        expect(made.status).toBe(201);
        const row = await prisma.conversationMessage.findUniqueOrThrow({
            where: { id: String(made.body.id) },
            select: { conversation: { select: { id: true, phone: true } } },
        });
        expect(row.conversation.id).not.toBe(elsewhere.id);
        expect(row.conversation.phone).toBe(b.phone);
    });

    it("refuses a number that isn't E.164, and a body naming nobody", async () => {
        const b = await business();
        const key = await secretKey(b);
        for (const body of [
            { phone: "98765 43210", text: "Hi" },
            { text: "Hi" },
            { customerId: b.contactId, phone: b.phone, text: "Hi" },
            { customerId: b.contactId },
        ]) {
            const res = await call(key, "POST", "/v1/messages", body);
            expect(res.status).toBe(400);
            expect(res.body.error?.code).toBe("invalid_request");
        }
    });

    it("sends once for one Idempotency-Key", async () => {
        const b = await business();
        const key = await secretKey(b);
        const headers = { "idempotency-key": uniq("idem") };
        const first = await call(
            key,
            "POST",
            "/v1/messages",
            reminder(b),
            headers,
        );
        const again = await call(
            key,
            "POST",
            "/v1/messages",
            reminder(b),
            headers,
        );
        expect(first.status).toBe(201);
        expect(again.body).toEqual(first.body);
        expect(await sendJobs(b.orgId)).toHaveLength(1);
    });

    it("keeps a key to its own business", async () => {
        const a = await business();
        const other = await business();
        const keyA = await secretKey(a);
        const keyB = await secretKey(other);
        const sent = await call(keyA, "POST", "/v1/messages", reminder(a));
        expect(sent.status).toBe(201);
        // B names A's customer: not found, nothing sent from either number.
        const cross = await call(keyB, "POST", "/v1/messages", reminder(a));
        expect(cross.status).toBe(404);
        expect(await sendJobs(other.orgId)).toEqual([]);
        // And can't read A's message.
        const read = await call(
            keyB,
            "GET",
            `/v1/messages/${String(sent.body.id)}`,
        );
        expect(read.status).toBe(404);
    });

    it("needs message:write to send and message:read to read", async () => {
        const b = await business();
        const reader = await secretKey(b, ["message:read"]);
        const refused = await call(reader, "POST", "/v1/messages", reminder(b));
        expect(refused.status).toBe(403);
        expect(refused.body.error?.code).toBe("forbidden");

        const writer = await secretKey(b);
        const sent = await call(writer, "POST", "/v1/messages", reminder(b));
        const nobody = await secretKey(b, ["contact:read"]);
        const read = await call(
            nobody,
            "GET",
            `/v1/messages/${String(sent.body.id)}`,
        );
        expect(read.status).toBe(403);
        const ok = await call(
            reader,
            "GET",
            `/v1/messages/${String(sent.body.id)}`,
        );
        expect(ok.status).toBe(200);
    });

    it("says to connect WhatsApp when the number is gone", async () => {
        const b = await business();
        await prisma.messageChannel.update({
            where: { id: b.channelId },
            data: { status: "DISCONNECTED" },
        });
        const key = await secretKey(b);
        const res = await call(key, "POST", "/v1/messages", reminder(b));
        expect(res.status).toBe(409);
    });
});

describe("message webhooks", () => {
    async function subscribed(b: Biz) {
        await prisma.webhookEndpoint.create({
            data: {
                organizationId: b.orgId,
                createdByUserId: b.userId,
                url: "https://hooks.example.com/saroh",
                events: ["message.received", "message.status_changed"],
                secretCiphertext: "x",
                secretIv: "x",
                secretAuthTag: "x",
            },
        });
    }
    const deliveries = (orgId: string, event: string) =>
        prisma.webhookDelivery.findMany({
            where: { organizationId: orgId, event },
        });
    const apply = (b: Biz, value: Record<string, unknown>) =>
        runInOrgContext(b.orgId, () =>
            applyMessages({
                organizationId: b.orgId,
                channelId: b.channelId,
                value,
            }),
        );

    it("tells message.received once, however often Meta sends it", async () => {
        const b = await business();
        await subscribed(b);
        const wamid = `wamid.${uniq("in")}`;
        const value = inboundText({
            wamid,
            body: "Is the 7am class on?",
            waId: b.phone.slice(1),
        });
        await apply(b, value);
        await apply(b, value);
        const sent = await deliveries(b.orgId, "message.received");
        const m = await prisma.conversationMessage.findFirstOrThrow({
            where: { organizationId: b.orgId, externalId: wamid },
        });
        expect(sent.map((d) => d.payload)).toEqual([{ ref: m.id }]);
    });

    it("tells message.status_changed once per forward move", async () => {
        const b = await business();
        await subscribed(b);
        const key = await secretKey(b);
        const made = await call(key, "POST", "/v1/messages", reminder(b));
        const wamid = `wamid.${uniq("out")}`;
        await prisma.conversationMessage.update({
            where: { id: String(made.body.id) },
            data: { status: "SENT", externalId: wamid },
        });
        await apply(b, statusOf(wamid, "delivered"));
        await apply(b, statusOf(wamid, "delivered"));
        // Late and backwards: not a change.
        await apply(b, statusOf(wamid, "sent"));
        await apply(b, statusOf(wamid, "read"));
        const sent = await deliveries(b.orgId, "message.status_changed");
        expect(sent.map((d) => d.payload)).toEqual([
            { ref: made.body.id },
            { ref: made.body.id },
        ]);
        const read = await call(
            key,
            "GET",
            `/v1/messages/${String(made.body.id)}`,
        );
        expect(read.body.status).toBe("read");
    });

    it("queues nothing for a business with no address listening", async () => {
        const b = await business();
        const wamid = `wamid.${uniq("in")}`;
        await apply(
            b,
            inboundText({ wamid, body: "Hello", waId: b.phone.slice(1) }),
        );
        expect(await deliveries(b.orgId, "message.received")).toEqual([]);
    });
});
