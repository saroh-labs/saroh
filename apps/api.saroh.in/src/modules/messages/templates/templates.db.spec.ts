import { prisma, runInOrgContext } from "@saroh/database";

import { encryptWithKey } from "../../../common/crypto";
import type { OrganizationContext } from "../../../common/types/organization-context";
import { FakeWaGraph } from "../meta/fake-wa-graph";
import type { WaTemplate } from "../meta/wa-graph.port";
import { channelTokenKey } from "../sealing";
import { FIELD_HANDLERS } from "../webhook/fields";
import { TemplatesService } from "./templates.service";

/**
 * WhatsApp templates (WA3) on a real database: sync is idempotent and
 * follows Meta's deletions, create and delete go through Meta, and Meta's
 * status, pause, quality and category webhooks land on the right row.
 * Service calls run in the business's RLS context, as a request does.
 */

let n = 0;
const uniq = (p: string) => `${p}-${process.pid}-${++n}`;

async function business(connected = true) {
    const org = await prisma.organization.create({
        data: { name: "Prana Yoga Studio", slug: uniq("wa-tpl") },
    });
    const user = await prisma.user.create({
        data: { email: `${uniq("owner")}@example.com`, name: "Owner" },
    });
    const sealed = encryptWithKey("biz-token", channelTokenKey());
    const channel = connected
        ? await prisma.messageChannel.create({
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
          })
        : null;
    const ctx: OrganizationContext = {
        organizationId: org.id,
        userId: user.id,
        role: "OWNER",
    };
    return { ctx, channel };
}

const metaTemplate = (
    name: string,
    patch: Partial<WaTemplate> = {},
): WaTemplate => ({
    id: `meta-${name}`,
    name,
    language: "en",
    category: "UTILITY",
    status: "APPROVED",
    quality: "GREEN",
    rejectedReason: "NONE",
    components: [{ type: "BODY", text: `Hi {{first_name}}, ${name}.` }],
    ...patch,
});

describe("WhatsApp templates", () => {
    const graph = new FakeWaGraph();
    const service = new TemplatesService(graph);
    const as = <T>(ctx: OrganizationContext, fn: () => Promise<T>) =>
        runInOrgContext(ctx.organizationId, fn);

    beforeEach(() => graph.reset());
    afterAll(() => prisma.$disconnect());

    it("says there's nothing without a WhatsApp number, and refuses a sync", async () => {
        const { ctx } = await business(false);
        await expect(as(ctx, () => service.list(ctx))).resolves.toEqual({
            channel: null,
            templates: [],
            canChange: true,
        });
        await expect(as(ctx, () => service.sync(ctx))).rejects.toMatchObject({
            status: 409,
        });
    });

    it("syncs idempotently and marks what Meta no longer has", async () => {
        const { ctx, channel } = await business();
        const account = channel!.accountId!;
        graph.templates.set(account, [
            metaTemplate("booking_confirmed"),
            metaTemplate("festive_offer", {
                category: "MARKETING",
                status: "PAUSED",
            }),
        ]);

        await as(ctx, () => service.sync(ctx));
        await as(ctx, () => service.sync(ctx));
        const first = await as(ctx, () => service.list(ctx));
        expect(first.templates.map((t) => t.name).sort()).toEqual([
            "booking_confirmed",
            "festive_offer",
        ]);
        expect(
            await prisma.whatsAppTemplate.count({
                where: { channelId: channel!.id },
            }),
        ).toBe(2);
        expect(
            first.templates.find((t) => t.name === "booking_confirmed"),
        ).toMatchObject({
            status: "APPROVED",
            quality: "GREEN",
            rejectedReason: null,
        });

        graph.templates.set(account, [
            metaTemplate("booking_confirmed", { status: "REJECTED" }),
        ]);
        await expect(as(ctx, () => service.sync(ctx))).resolves.toEqual({
            synced: 1,
            removed: 1,
        });
        const after = await as(ctx, () => service.list(ctx));
        expect(after.templates.map((t) => [t.name, t.status])).toEqual([
            ["booking_confirmed", "REJECTED"],
        ]);
    });

    it("sends a new template to Meta and keeps it PENDING; a second of the same name is refused", async () => {
        const { ctx, channel } = await business();
        const dto = {
            label: "Class reminder",
            category: "UTILITY" as const,
            language: "en",
            body: "Hi {{first_name}}, see you tomorrow.",
            examples: { first_name: "Meera" },
        };
        const made = await as(ctx, () => service.create(ctx, dto));
        expect(made).toMatchObject({
            name: "class_reminder",
            status: "PENDING",
        });
        expect(graph.templates.get(channel!.accountId!)?.[0].name).toBe(
            "class_reminder",
        );
        await expect(
            as(ctx, () => service.create(ctx, dto)),
        ).rejects.toMatchObject({
            status: 409,
        });
        await expect(
            as(ctx, () =>
                service.create(ctx, {
                    ...dto,
                    label: "Other",
                    body: "{{first_name}} hi",
                }),
            ),
        ).rejects.toMatchObject({ status: 400 });

        await as(ctx, () => service.remove(ctx, made.id));
        expect(graph.templates.get(channel!.accountId!)).toEqual([]);
        await expect(
            as(ctx, () => service.detail(ctx, made.id)),
        ).rejects.toMatchObject({
            status: 404,
        });
    });

    it("makes one from Meta's library, asking for the website its button needs", async () => {
        const { ctx } = await business();
        const lib = await as(ctx, () => service.library(ctx));
        expect(lib.length).toBeGreaterThan(0);
        await expect(
            as(ctx, () => service.useLibrary(ctx, "order_shipped_1", {})),
        ).rejects.toMatchObject({ status: 400 });
        const made = await as(ctx, () =>
            service.useLibrary(ctx, "order_shipped_1", {
                url: "https://example.com/track",
            }),
        );
        expect(made).toMatchObject({
            libraryName: "order_shipped_1",
            category: "UTILITY",
        });
    });

    it("never shows another business's template", async () => {
        const a = await business();
        const b = await business();
        graph.templates.set(a.channel!.accountId!, [
            metaTemplate("secret_offer"),
        ]);
        await as(a.ctx, () => service.sync(a.ctx));
        const [row] = (await as(a.ctx, () => service.list(a.ctx))).templates;
        await expect(
            as(b.ctx, () => service.detail(b.ctx, row.id)),
        ).rejects.toMatchObject({
            status: 404,
        });
        expect((await as(b.ctx, () => service.list(b.ctx))).templates).toEqual(
            [],
        );
    });

    describe("Meta's template webhooks", () => {
        async function synced() {
            const biz = await business();
            graph.templates.set(biz.channel!.accountId!, [
                metaTemplate("payment_due"),
            ]);
            await as(biz.ctx, () => service.sync(biz.ctx));
            const change = (value: unknown) => ({
                organizationId: biz.ctx.organizationId,
                channelId: biz.channel!.id,
                value,
            });
            const row = () =>
                prisma.whatsAppTemplate.findFirstOrThrow({
                    where: { channelId: biz.channel!.id, name: "payment_due" },
                });
            return { change, row };
        }
        const ids = {
            message_template_id: "meta-payment_due",
            message_template_name: "payment_due",
            message_template_language: "en",
        };

        it("applies rejection with Meta's reason, then approval", async () => {
            const { change, row } = await synced();
            await FIELD_HANDLERS.message_template_status_update(
                change({ ...ids, event: "REJECTED", reason: "INVALID_FORMAT" }),
            );
            expect(await row()).toMatchObject({
                status: "REJECTED",
                rejectedReason: "INVALID_FORMAT",
            });
            await FIELD_HANDLERS.message_template_status_update(
                change({ ...ids, event: "APPROVED", reason: "NONE" }),
            );
            expect(await row()).toMatchObject({
                status: "APPROVED",
                rejectedReason: null,
            });
        });

        it("pauses for 3 hours, then 6, and a reinstatement clears it", async () => {
            const { change, row } = await synced();
            const hoursLeft = async () =>
                Math.round(
                    ((await row()).pausedUntil!.getTime() - Date.now()) /
                        3_600_000,
                );
            await FIELD_HANDLERS.message_template_status_update(
                change({
                    ...ids,
                    event: "PAUSED",
                    other_info: { title: "FIRST_PAUSE" },
                }),
            );
            expect((await row()).status).toBe("PAUSED");
            expect(await hoursLeft()).toBe(3);
            await FIELD_HANDLERS.message_template_status_update(
                change({
                    ...ids,
                    event: "PAUSED",
                    other_info: { title: "SECOND_PAUSE" },
                }),
            );
            expect(await hoursLeft()).toBe(6);
            await FIELD_HANDLERS.message_template_status_update(
                change({ ...ids, event: "REINSTATED" }),
            );
            expect(await row()).toMatchObject({
                status: "APPROVED",
                pausedUntil: null,
            });
        });

        it("keeps the quality Meta reports", async () => {
            const { change, row } = await synced();
            await FIELD_HANDLERS.message_template_quality_update(
                change({
                    ...ids,
                    previous_quality_score: "GREEN",
                    new_quality_score: "RED",
                }),
            );
            expect((await row()).quality).toBe("RED");
        });

        it("flags a utility template Meta now counts as marketing", async () => {
            const { change, row } = await synced();
            await FIELD_HANDLERS.template_category_update(
                change({ ...ids, correct_category: "MARKETING" }),
            );
            expect(await row()).toMatchObject({
                category: "UTILITY",
                previousCategory: null,
            });
            await FIELD_HANDLERS.template_category_update(
                change({
                    ...ids,
                    previous_category: "UTILITY",
                    new_category: "MARKETING",
                }),
            );
            expect(await row()).toMatchObject({
                category: "MARKETING",
                previousCategory: "UTILITY",
            });
        });

        it("takes new words from a components update, keeping the rest", async () => {
            const { change, row } = await synced();
            await FIELD_HANDLERS.message_template_components_update(
                change({
                    ...ids,
                    message_template_element:
                        "Hi {{first_name}}, your bill is due.",
                    message_template_footer: "Thank you",
                }),
            );
            expect((await row()).components).toEqual([
                { type: "BODY", text: "Hi {{first_name}}, your bill is due." },
                { type: "FOOTER", text: "Thank you" },
            ]);
        });

        it("leaves an unknown template for the next sync", async () => {
            const { change } = await synced();
            await expect(
                FIELD_HANDLERS.message_template_status_update(
                    change({ message_template_id: "nope", event: "APPROVED" }),
                ),
            ).resolves.toBeUndefined();
        });
    });
});
