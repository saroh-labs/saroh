/**
 * Connecting a business's own WhatsApp (DEC-306, U2) against a real
 * Postgres and the fake Graph: the code buys a token that is kept sealed,
 * the app is subscribed, the number registered unless the Business app
 * keeps it (coexistence); manual connect answers only under
 * MESSAGES_MANUAL_CONNECT; one number belongs to one business; and
 * disconnecting keeps every conversation.
 */
import { prisma } from "@saroh/database";

import { socialBusiness, uniq } from "../../../../test/fixtures/social";
import { env } from "../../../env";
import { FakeWaGraph } from "../meta/fake-wa-graph";
import { WhatsAppConnectService } from "./connect.service";

const mutableEnv = env as {
    META_APP_ID?: string;
    META_APP_SECRET?: string;
    META_ES_CONFIG_ID?: string;
    MESSAGES_MANUAL_CONNECT?: "1";
};
const saved = { ...mutableEnv };

beforeEach(() => {
    mutableEnv.META_APP_ID = "1234";
    mutableEnv.META_APP_SECRET = "test-secret";
    mutableEnv.META_ES_CONFIG_ID = "5678";
    delete mutableEnv.MESSAGES_MANUAL_CONNECT;
});
afterAll(async () => {
    Object.assign(mutableEnv, saved);
    await prisma.$disconnect();
});

const digits = () =>
    String(Date.now()) + String(Math.floor(Math.random() * 1e6));

function setup() {
    const graph = new FakeWaGraph();
    return { graph, service: new WhatsAppConnectService(graph) };
}

describe("WhatsAppConnectService", () => {
    it("connects a new number: subscribed, registered, sealed", async () => {
        const { graph, service } = setup();
        const ctx = await socialBusiness();
        const wabaId = digits();
        const phoneNumberId = digits();

        const view = await service.connect(ctx, {
            code: uniq("code"),
            wabaId,
            phoneNumberId,
        });

        expect(view).toMatchObject({
            status: "CONNECTED",
            address: "+1 555 010 0000",
            coexistence: false,
            currency: "INR",
            quality: "GREEN",
        });
        expect(graph.subscribed.has(wabaId)).toBe(true);
        expect(graph.registered.has(phoneNumberId)).toBe(true);
        const row = await prisma.messageChannel.findFirstOrThrow({
            where: { organizationId: ctx.organizationId },
        });
        expect(row.externalId).toBe(phoneNumberId);
        expect(row.tokenCiphertext).toBeTruthy();
        expect(row.tokenCiphertext).not.toContain("fake-token");
        expect((await service.channels(ctx)).whatsapp?.address).toBe(
            "+1 555 010 0000",
        );
    });

    it("never registers a coexistence number", async () => {
        const { graph, service } = setup();
        const ctx = await socialBusiness();
        const phoneNumberId = digits();
        const view = await service.connect(ctx, {
            code: uniq("code"),
            wabaId: digits(),
            phoneNumberId,
            coexistence: true,
        });
        expect(view.coexistence).toBe(true);
        expect(graph.registered.has(phoneNumberId)).toBe(false);
    });

    it("answers 503 while Embedded Signup isn't set up", async () => {
        const { service } = setup();
        const ctx = await socialBusiness();
        delete mutableEnv.META_ES_CONFIG_ID;
        expect(() => service.signupConfig(ctx)).toThrow(/isn't set up/);
        await expect(
            service.connect(ctx, {
                code: "c",
                wabaId: digits(),
                phoneNumberId: digits(),
            }),
        ).rejects.toMatchObject({ status: 503 });
        expect((await service.channels(ctx)).connect).toEqual({
            signup: false,
            manual: false,
        });
    });

    it("says Meta refused in plain words, storing nothing", async () => {
        const { graph, service } = setup();
        const ctx = await socialBusiness();
        graph.failNext("subscribeApp", "auth");
        await expect(
            service.connect(ctx, {
                code: "c",
                wabaId: digits(),
                phoneNumberId: digits(),
            }),
        ).rejects.toMatchObject({ status: 502 });
        expect(
            await prisma.messageChannel.count({
                where: { organizationId: ctx.organizationId },
            }),
        ).toBe(0);
    });

    it("refuses a member without comms:manage", async () => {
        const { service } = setup();
        const ctx = await socialBusiness("MEMBER");
        await expect(
            service.connect(ctx, {
                code: "c",
                wabaId: digits(),
                phoneNumberId: digits(),
            }),
        ).rejects.toMatchObject({ status: 403 });
    });

    it("manual connect is a 404 unless MESSAGES_MANUAL_CONNECT=1", async () => {
        const { graph, service } = setup();
        const ctx = await socialBusiness();
        const dto = {
            token: "pasted",
            wabaId: digits(),
            phoneNumberId: digits(),
        };
        await expect(service.manual(ctx, dto)).rejects.toMatchObject({
            status: 404,
        });

        mutableEnv.MESSAGES_MANUAL_CONNECT = "1";
        const view = await service.manual(ctx, dto);
        expect(view.status).toBe("CONNECTED");
        expect(graph.registered.size).toBe(0);
        expect((await service.channels(ctx)).connect.manual).toBe(true);
    });

    it("keeps one number with one business", async () => {
        const { service } = setup();
        const a = await socialBusiness();
        const b = await socialBusiness();
        const phoneNumberId = digits();
        await service.connect(a, {
            code: "a",
            wabaId: digits(),
            phoneNumberId,
        });
        await expect(
            service.connect(b, { code: "b", wabaId: digits(), phoneNumberId }),
        ).rejects.toMatchObject({ status: 409 });
    });

    it("disconnecting keeps the conversations and frees the number", async () => {
        const { service } = setup();
        const ctx = await socialBusiness();
        const phoneNumberId = digits();
        await service.connect(ctx, {
            code: "c",
            wabaId: digits(),
            phoneNumberId,
        });
        const channel = await prisma.messageChannel.findFirstOrThrow({
            where: { organizationId: ctx.organizationId },
        });
        await prisma.conversation.create({
            data: {
                organizationId: ctx.organizationId,
                channelId: channel.id,
                externalUserId: "919800000000",
                lastMessageAt: new Date(),
            },
        });

        await service.disconnect(ctx);

        const after = await prisma.messageChannel.findUniqueOrThrow({
            where: { id: channel.id },
        });
        expect(after).toMatchObject({
            status: "DISCONNECTED",
            externalId: null,
            tokenCiphertext: null,
        });
        expect(
            await prisma.conversation.count({
                where: { channelId: channel.id },
            }),
        ).toBe(1);
        expect((await service.channels(ctx)).whatsapp).toBeNull();
        await expect(service.disconnect(ctx)).rejects.toMatchObject({
            status: 404,
        });

        // Another business may now connect the number.
        const other = await socialBusiness();
        await expect(
            service.connect(other, {
                code: "o",
                wabaId: digits(),
                phoneNumberId,
            }),
        ).resolves.toMatchObject({ status: "CONNECTED" });
    });
});
