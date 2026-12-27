/**
 * "Who is this?" (WA17) on a real database: an exact phone is suggested
 * first, a look-alike name only as a suggestion; linking stays inside the
 * business; a new customer is added by their number; Undo unlinks.
 */
import { prisma, runInOrgContext } from "@saroh/database";

import type { OrganizationContext } from "../../../common/types/organization-context";
import { ConversationLinkService } from "./conversation-link.service";

const tag = `${process.pid}-${Date.now()}`;
let seq = 0;
const next = () => `${tag}-${++seq}`;

const service = new ConversationLinkService();
const as = <T>(ctx: OrganizationContext, fn: () => Promise<T>) =>
    runInOrgContext(ctx.organizationId, fn);

let ownerId = "";
beforeAll(async () => {
    ownerId = (
        await prisma.user.create({ data: { email: `wa17-${tag}@example.com` } })
    ).id;
});
afterAll(() => prisma.$disconnect());

async function business(): Promise<OrganizationContext> {
    const org = await prisma.organization.create({
        data: { name: "Prana Yoga Studio", slug: `wa17-${next()}` },
    });
    return { organizationId: org.id, userId: ownerId, role: "OWNER" };
}

async function person(
    ctx: OrganizationContext,
    firstName: string,
    lastName: string,
    phone: string | null = null,
) {
    return (
        await prisma.contact.create({
            data: {
                organizationId: ctx.organizationId,
                email: `p-${next()}@example.com`,
                firstName,
                lastName,
                phone,
            },
        })
    ).id;
}

async function chat(
    ctx: OrganizationContext,
    p: { phone?: string | null; profileName?: string | null } = {},
) {
    const channel = await prisma.messageChannel.upsert({
        where: {
            organizationId_kind: {
                organizationId: ctx.organizationId,
                kind: "WHATSAPP",
            },
        },
        update: {},
        create: {
            organizationId: ctx.organizationId,
            kind: "WHATSAPP",
            externalId: `pn-${next()}`,
        },
    });
    return prisma.conversation.create({
        data: {
            organizationId: ctx.organizationId,
            channelId: channel.id,
            externalUserId: `wa-${next()}`,
            phone: p.phone ?? null,
            profileName: p.profileName ?? null,
        },
    });
}

describe("Who is this?", () => {
    it("suggests the exact phone first, then look-alike names, and links none of them", async () => {
        const ctx = await business();
        const byPhone = await person(ctx, "Rohan", "Mehta", "+91 90000 11122");
        const byName = await person(ctx, "Rohan", "Kapoor");
        await person(ctx, "Meera", "Sharma");
        const other = await business();
        await person(other, "Rohan", "Elsewhere");
        const c = await chat(ctx, {
            phone: "+919000011122",
            profileName: "rohan.runs",
        });

        const s = await as(ctx, () => service.suggestions(ctx, c.id));
        expect(s.candidates.map((x) => [x.contactId, x.matchedOn])).toEqual([
            [byPhone, "phone"],
            [byName, "name"],
        ]);
        const still = await prisma.conversation.findUniqueOrThrow({
            where: { id: c.id },
        });
        expect(still.contactId).toBeNull();
    });

    it("calls a website visitor's number what they typed, not the same number", async () => {
        const ctx = await business();
        const meera = await person(ctx, "Meera", "Sharma", "+91 90000 33344");
        const site = await prisma.messageChannel.create({
            data: {
                organizationId: ctx.organizationId,
                kind: "WEBCHAT",
                name: "Website chat",
            },
        });
        const c = await prisma.conversation.create({
            data: {
                organizationId: ctx.organizationId,
                channelId: site.id,
                externalUserId: `visitor_${next()}`,
                phone: "+919000033344",
            },
        });
        const s = await as(ctx, () => service.suggestions(ctx, c.id));
        expect(s.candidates.map((x) => [x.contactId, x.matchedOn])).toEqual([
            [meera, "typed"],
        ]);
    });

    it("links to a customer, and Undo unlinks", async () => {
        const ctx = await business();
        const rohan = await person(ctx, "Rohan", "Kapoor");
        const c = await chat(ctx, { profileName: "rohan.runs" });
        await expect(
            as(ctx, () => service.link(ctx, c.id, { contactId: rohan })),
        ).resolves.toEqual({ conversationId: c.id, contactId: rohan });
        await as(ctx, () => service.unlink(ctx, c.id));
        expect(
            (
                await prisma.conversation.findUniqueOrThrow({
                    where: { id: c.id },
                })
            ).contactId,
        ).toBeNull();
    });

    it("refuses another business's customer or chat", async () => {
        const ctx = await business();
        const other = await business();
        const theirs = await person(other, "Rohan", "Mehta");
        const mine = await chat(ctx);
        const theirChat = await chat(other);
        const someone = await person(ctx, "A", "B");
        await expect(
            as(ctx, () => service.link(ctx, mine.id, { contactId: theirs })),
        ).rejects.toMatchObject({ status: 404 });
        await expect(
            as(ctx, () =>
                service.link(ctx, theirChat.id, { contactId: someone }),
            ),
        ).rejects.toMatchObject({ status: 404 });
        await expect(
            as(ctx, () => service.suggestions(ctx, theirChat.id)),
        ).rejects.toMatchObject({ status: 404 });
    });

    it("adds a new customer by the chat's number, or finds the one who has it", async () => {
        const ctx = await business();
        const c = await chat(ctx, { phone: "+919811122334" });
        const made = await as(ctx, () =>
            service.link(ctx, c.id, { newCustomer: { name: "Rohan Mehta" } }),
        );
        const contact = await prisma.contact.findUniqueOrThrow({
            where: { id: made.contactId },
        });
        expect(contact).toMatchObject({
            organizationId: ctx.organizationId,
            firstName: "Rohan",
            lastName: "Mehta",
            phone: "+919811122334",
            source: "messages",
        });
        // A second chat from the same number is the same person.
        const again = await chat(ctx, { phone: "+919811122334" });
        const second = await as(ctx, () =>
            service.link(ctx, again.id, { newCustomer: { name: "R" } }),
        );
        expect(second.contactId).toBe(made.contactId);

        const noPhone = await chat(ctx, { profileName: "@someone" });
        const plain = await as(ctx, () =>
            service.link(ctx, noPhone.id, { newCustomer: { name: "Someone" } }),
        );
        expect(plain.contactId).not.toBe(made.contactId);
    });

    it("never trusts the number a website visitor typed, even sent back by the caller (DEC-319)", async () => {
        const ctx = await business();
        const site = await prisma.messageChannel.create({
            data: {
                organizationId: ctx.organizationId,
                kind: "WEBCHAT",
                name: "Website chat",
            },
        });
        const trustOf = async (typed: string, given?: string) => {
            const c = await prisma.conversation.create({
                data: {
                    organizationId: ctx.organizationId,
                    channelId: site.id,
                    externalUserId: `visitor_${next()}`,
                    phone: typed,
                },
            });
            const { contactId } = await as(ctx, () =>
                service.link(ctx, c.id, {
                    newCustomer: { name: "Asha", phone: given },
                }),
            );
            const made = await prisma.contact.findUniqueOrThrow({
                where: { id: contactId },
            });
            return made.phoneTrusted;
        };
        expect(await trustOf("+919800000001")).toBe(false);
        expect(await trustOf("+919800000002", "98000 00002")).toBe(false);
        // The same number, its country code added (outside India).
        expect(await trustOf("(415) 555-0134", "+14155550134")).toBe(false);
    });

    it("asks for exactly one of a customer or a new one, and the right powers", async () => {
        const ctx = await business();
        const c = await chat(ctx);
        await expect(
            as(ctx, () => service.link(ctx, c.id, {})),
        ).rejects.toMatchObject({ status: 400 });
        const writer = {
            ...ctx,
            actions: new Set(["message:read", "message:write"]),
        } as OrganizationContext;
        await expect(
            as(ctx, () =>
                service.link(writer, c.id, { newCustomer: { name: "New" } }),
            ),
        ).rejects.toMatchObject({ status: 403 });
        const reader = {
            ...ctx,
            actions: new Set(["message:read"]),
        } as OrganizationContext;
        await expect(
            as(ctx, () => service.unlink(reader, c.id)),
        ).rejects.toMatchObject({ status: 403 });
    });
});
