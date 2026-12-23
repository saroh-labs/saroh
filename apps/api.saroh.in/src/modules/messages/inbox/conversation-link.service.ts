import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from "@nestjs/common";
import type { Prisma } from "@saroh/database";
import { prisma } from "@saroh/database";

import type { OrganizationContext } from "../../../common/types/organization-context";
import { phoneContactInTx } from "../../bookings/phone-booker";
import {
    contactEmailForDisplay,
    reservedPhoneEmail,
} from "../../contacts/contact-email";
import { normalisePhone } from "../../customer-workspace/duplicates";
import { contactByPhone } from "../../orders/walk-in-customer";
import { authorize } from "../../organizations/organization-policy";
import { emitWebhook } from "../../outbound-webhooks/emitter";

/** Someone the chat may be: an exact phone match, or a name that looks alike. */
export interface LinkCandidate {
    contactId: string;
    name: string | null;
    /** Never a reserved placeholder. */
    email: string | null;
    phone: string | null;
    /**
     * `phone`: the same WhatsApp number. `typed`: the number a website
     * visitor typed, unverified. `name`: only a suggestion. Only `phone`
     * is ever linked on its own (by the webhook).
     */
    matchedOn: "phone" | "typed" | "name";
}

export interface LinkSuggestions {
    conversation: {
        id: string;
        phone: string | null;
        profileName: string | null;
        contactId: string | null;
    };
    candidates: LinkCandidate[];
}

export interface LinkInput {
    contactId?: string;
    newCustomer?: { name: string; phone?: string };
}

/** How many look-alike names are offered. */
const NAME_SUGGESTIONS = 5;

/** Where a customer added from "Who is this?" says they came from. */
export const LINK_CONTACT_SOURCE = "messages";

/**
 * "Who is this?" (WA17, DEC-306): a chat Saroh couldn't place is linked to
 * a customer by someone on the team. Suggestions are an exact phone first,
 * then names that look alike; a name is never linked on its own. (An exact
 * verified email would come next, but no channel gives one yet: website
 * chat, U12, will.) Linking, unlinking and adding a customer ask
 * `message:write`; adding also `contact:write`.
 */
@Injectable()
export class ConversationLinkService {
    async suggestions(
        ctx: OrganizationContext,
        conversationId: string,
    ): Promise<LinkSuggestions> {
        authorize(ctx, "message:read");
        const c = await this.conversation(ctx, conversationId);
        const org = ctx.organizationId;
        const key = normalisePhone(c.phone);
        const byPhone = key ? await contactByPhone(prisma, org, key) : null;
        const word = (c.profileName ?? "")
            .replace(/^@/, "")
            .split(/[\s._-]+/)
            .find((w) => w.length >= 2);
        const byName = word
            ? await prisma.contact.findMany({
                  where: {
                      organizationId: org,
                      mergedIntoId: null,
                      removedAt: null,
                      id: byPhone ? { not: byPhone } : undefined,
                      OR: [
                          {
                              firstName: {
                                  startsWith: word,
                                  mode: "insensitive",
                              },
                          },
                          {
                              lastName: {
                                  startsWith: word,
                                  mode: "insensitive",
                              },
                          },
                      ],
                  },
                  orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
                  take: NAME_SUGGESTIONS,
                  select: { id: true },
              })
            : [];
        // A website visitor's number is whatever they typed: never "the same number".
        const numberIs: LinkCandidate["matchedOn"] =
            c.channel.kind === "WEBCHAT" ? "typed" : "phone";
        const ids: { id: string; matchedOn: LinkCandidate["matchedOn"] }[] = [
            ...(byPhone ? [{ id: byPhone, matchedOn: numberIs }] : []),
            ...byName.map((r) => ({ id: r.id, matchedOn: "name" as const })),
        ];
        const people = await prisma.contact.findMany({
            where: { organizationId: org, id: { in: ids.map((i) => i.id) } },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                phone: true,
            },
        });
        const byId = new Map(people.map((p) => [p.id, p]));
        return {
            conversation: {
                id: c.id,
                phone: c.phone,
                profileName: c.profileName,
                contactId: c.contactId,
            },
            candidates: ids.flatMap(({ id, matchedOn }) => {
                const p = byId.get(id);
                if (!p) return [];
                const name =
                    [p.firstName, p.lastName].filter(Boolean).join(" ") || null;
                return [
                    {
                        contactId: id,
                        name,
                        email: contactEmailForDisplay(p.email),
                        phone: p.phone,
                        matchedOn,
                    },
                ];
            }),
        };
    }

    /** Link the chat to a customer of this business, or to a new one. */
    async link(
        ctx: OrganizationContext,
        conversationId: string,
        input: LinkInput,
    ): Promise<{ conversationId: string; contactId: string }> {
        authorize(ctx, "message:write");
        const { contactId: chosen, newCustomer } = input;
        if (!!chosen === !!newCustomer) {
            throw new BadRequestException(
                "Choose a customer, or add a new one.",
            );
        }
        if (newCustomer) authorize(ctx, "contact:write");
        const c = await this.conversation(ctx, conversationId);
        const org = ctx.organizationId;
        const contactId = await prisma.$transaction(async (tx) => {
            let id: string;
            if (chosen) {
                const found = await tx.contact.findFirst({
                    where: {
                        id: chosen,
                        organizationId: org,
                        mergedIntoId: null,
                        removedAt: null,
                    },
                    select: { id: true },
                });
                if (!found) throw new NotFoundException("Customer not found");
                id = found.id;
            } else if (newCustomer) {
                id = await newContactInTx(tx, org, {
                    name: newCustomer.name,
                    phone: newCustomer.phone ?? c.phone ?? undefined,
                    // A number the team gave, or the WhatsApp chat's own;
                    // one a website visitor typed is proven by nothing.
                    trusted:
                        newCustomer.phone !== undefined ||
                        c.channel.kind !== "WEBCHAT",
                });
            } else {
                throw new BadRequestException("Choose a customer.");
            }
            await tx.conversation.updateMany({
                where: { id: c.id, organizationId: org },
                data: { contactId: id },
            });
            return id;
        });
        return { conversationId: c.id, contactId };
    }

    /** Undo a link (an exact match Saroh made, or the team's). */
    async unlink(
        ctx: OrganizationContext,
        conversationId: string,
    ): Promise<{ conversationId: string; contactId: null }> {
        authorize(ctx, "message:write");
        const c = await this.conversation(ctx, conversationId);
        await prisma.conversation.updateMany({
            where: { id: c.id, organizationId: ctx.organizationId },
            data: { contactId: null },
        });
        return { conversationId: c.id, contactId: null };
    }

    private async conversation(ctx: OrganizationContext, id: string) {
        const c = await prisma.conversation.findFirst({
            where: { id, organizationId: ctx.organizationId },
            select: {
                id: true,
                phone: true,
                profileName: true,
                contactId: true,
                channel: { select: { kind: true } },
            },
        });
        if (!c) throw new NotFoundException("Conversation not found");
        return c;
    }
}

/**
 * A new customer from a chat: by their number the way a walk-in is (the
 * business's contact with that phone if one exists, else a new one); with
 * no number, a new contact with the no-email placeholder.
 */
async function newContactInTx(
    tx: Prisma.TransactionClient,
    organizationId: string,
    input: { name: string; phone?: string; trusted: boolean },
): Promise<string> {
    const key = normalisePhone(input.phone);
    if (key) {
        const made = await phoneContactInTx(
            tx,
            organizationId,
            {
                name: input.name,
                phone: input.phone,
                key,
                trusted: input.trusted,
            },
            LINK_CONTACT_SOURCE,
        );
        return made.id;
    }
    const words = input.name.trim().split(/\s+/).filter(Boolean);
    const made = await tx.contact.create({
        data: {
            organizationId,
            email: reservedPhoneEmail(),
            firstName: words[0] ?? null,
            lastName: words.length > 1 ? words.slice(1).join(" ") : null,
            source: LINK_CONTACT_SOURCE,
        },
        select: { id: true },
    });
    await emitWebhook(tx, {
        organizationId,
        type: "customer.created",
        id: made.id,
    });
    return made.id;
}
