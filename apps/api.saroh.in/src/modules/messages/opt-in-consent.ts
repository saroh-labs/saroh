import { Logger } from "@nestjs/common";
import type { Prisma } from "@saroh/database";
import { prisma } from "@saroh/database";

import { normalisePhone } from "../customer-workspace/duplicates";

/**
 * A customer's "Send me updates on WhatsApp" tick on a merchant site
 * (DEC-306, WA6). Business-initiated WhatsApp needs `Consent(WHATSAPP)`
 * GRANTED, so the box is offered, and its tick kept, only while the
 * business has a WhatsApp number connected.
 */

/** Where a tick on the site says it came from. */
export type WhatsappOptInSource = "site:booking" | "site:checkout";

const logger = new Logger("WhatsappOptIn");

/** A connected number, or one Meta flagged that still sends (ATTENTION). */
export async function whatsappConnected(
    organizationId: string,
): Promise<boolean> {
    const n = await prisma.messageChannel.count({
        where: {
            organizationId,
            kind: "WHATSAPP",
            status: { in: ["CONNECTED", "ATTENTION"] },
        },
    });
    return n > 0;
}

/**
 * The numbers someone at the business stopped WhatsApp from, however each
 * was typed. A yes on another contact whose number was never proven
 * (DEC-319) doesn't undo that stop: every send asks here first.
 */
export async function stoppedNumbers(
    db: Pick<Prisma.TransactionClient, "consent">,
    organizationId: string,
    /** Offers too: a stop on offers alone counts. */
    offers = false,
): Promise<(phone: string | null) => boolean> {
    const rows = await db.consent.findMany({
        where: {
            organizationId,
            channel: {
                in: offers ? ["WHATSAPP", "WHATSAPP_MARKETING"] : ["WHATSAPP"],
            },
            status: "REVOKED",
            contact: { phone: { not: null } },
        },
        select: { contact: { select: { phone: true } } },
    });
    const stopped = new Set(rows.map((r) => normalisePhone(r.contact.phone)));
    return (phone) => {
        const key = normalisePhone(phone);
        return key !== null && stopped.has(key);
    };
}

/**
 * Keep the tick as the contact's WhatsApp consent. Never fails the booking
 * or order it came with: that is already made, so a failed write is logged
 * and the answer goes out. True when it was kept.
 *
 * A Stop is undone only by someone whose phone is proven (DEC-319): the
 * number on a contact may be one the visitor merely typed, so a tick there
 * never turns a no back into a yes.
 */
export async function recordWhatsappOptIn(
    who: { organizationId: string; contactId: string },
    source: WhatsappOptInSource,
): Promise<boolean> {
    try {
        if (!(await whatsappConnected(who.organizationId))) return false;
        const { count } = await prisma.consent.createMany({
            data: [
                {
                    organizationId: who.organizationId,
                    contactId: who.contactId,
                    channel: "WHATSAPP",
                    status: "GRANTED",
                    source,
                },
            ],
            skipDuplicates: true,
        });
        if (count > 0) return true;
        // One is there already: in one statement, so a Stop landing now wins.
        const kept = await prisma.consent.updateMany({
            where: {
                organizationId: who.organizationId,
                contactId: who.contactId,
                channel: "WHATSAPP",
                OR: [
                    { status: { not: "REVOKED" } },
                    { contact: { phoneTrusted: true } },
                ],
            },
            data: { status: "GRANTED", source },
        });
        return kept.count > 0;
    } catch (err) {
        logger.warn(
            `WhatsApp opt-in not kept for a contact of ${who.organizationId} (${source}): ${err instanceof Error ? err.name : "error"}`,
        );
        return false;
    }
}
