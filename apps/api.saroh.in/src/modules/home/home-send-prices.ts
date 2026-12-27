import { NotFoundException } from "@nestjs/common";
import { prisma } from "@saroh/database";

import type { OrganizationContext } from "../../common/types/organization-context";
import { moneyWordsMinor } from "../../common/words-format";
import { authorize } from "../organizations/organization-policy";
import type { HomeAction, HomeInput } from "./home-model";
import { holds } from "./home-model";

/*
 * Send prices (DEC-307): a reply to an enquiry drafted from the business's
 * active services, each name with its price in its own currency. The API
 * only drafts it: the app opens it in the enquiry's own reply, where the
 * person checks it and sends it, or doesn't.
 */

type Db = typeof prisma;

/** How many services the draft lists at most. */
export const PRICE_LIST_LIMIT = 20;

/** The enquiry rows that can take a price list (the thread's Reply). */
const ENQUIRY_CODE = "CRM_UNANSWERED_MESSAGES";

/** The business's priced services a customer can book, oldest first. */
function pricedServices(db: Db, organizationId: string) {
    return db.service.findMany({
        where: {
            organizationId,
            status: "ACTIVE",
            deletedAt: null,
            isSample: false,
            priceCents: { not: null },
        },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        take: PRICE_LIST_LIMIT,
        select: { name: true, priceCents: true, currency: true },
    });
}

export interface PriceReply {
    /** The draft, for the reply box; never sent by the API. */
    text: string;
    /** How many services it lists. */
    services: number;
}

/** The draft words, pure. */
export function priceReplyText(
    firstName: string | null,
    services: {
        name: string;
        priceCents: number | null;
        currency: string | null;
    }[],
    fallbackCurrency: string | null,
): string {
    // A price with no currency anywhere is left out rather than guessed.
    const lines = services.flatMap((s) => {
        const currency = s.currency ?? fallbackCurrency;
        return currency && s.priceCents !== null
            ? [`• ${s.name}: ${moneyWordsMinor(s.priceCents, currency)}`]
            : [];
    });
    const hello = firstName
        ? `Hi ${firstName}, thanks for asking.`
        : "Hi, thanks for asking.";
    return [
        hello,
        "Here are our prices:",
        "",
        ...lines,
        "",
        "Let me know if you'd like to book a time.",
    ].join("\n");
}

/**
 * The draft for one customer's enquiry: who may reply (`message:write`)
 * reads it; another business's customer is a 404.
 */
export async function draftPriceReply(
    ctx: OrganizationContext,
    contactId: string,
    db: Db = prisma,
): Promise<PriceReply> {
    authorize(ctx, "message:write");
    const [contact, org, services] = await Promise.all([
        db.contact.findFirst({
            where: { id: contactId, organizationId: ctx.organizationId },
            select: { firstName: true },
        }),
        db.organization.findUnique({
            where: { id: ctx.organizationId },
            select: { currency: true },
        }),
        pricedServices(db, ctx.organizationId),
    ]);
    if (!contact) throw new NotFoundException("Customer not found");
    return {
        text: priceReplyText(
            contact.firstName?.trim() ? contact.firstName.trim() : null,
            services,
            org?.currency ?? null,
        ),
        services: services.length,
    };
}

/**
 * Send prices beside Reply on the enquiry rows (as `second`), for someone
 * who may reply, when the business has a priced service to list.
 */
export async function sendPricesOn(
    db: Db,
    actions: readonly HomeAction[],
    input: HomeInput,
): Promise<void> {
    if (!holds(input, "message:write")) return;
    const rows = (
        actions.find((a) => a.code === ENQUIRY_CODE)?.evidence ?? []
    ).filter((ev) => ev.inline?.kind === "REPLY" && !ev.second);
    if (rows.length === 0) return;
    const priced = await db.service.count({
        where: {
            organizationId: input.organizationId,
            status: "ACTIVE",
            deletedAt: null,
            isSample: false,
            priceCents: { not: null },
        },
    });
    if (priced === 0) return;
    for (const ev of rows) {
        const person = ev.inline?.person ?? null;
        ev.second = {
            kind: "SEND_PRICES",
            label: "Send prices",
            confirm: `This opens a reply to ${person ?? "them"} listing your services and prices. Nothing is sent until you send it.`,
            yes: "Open reply",
            done: "Prices sent",
            sends: true,
            undoable: false,
            target: ev.id,
            person,
        };
    }
}
