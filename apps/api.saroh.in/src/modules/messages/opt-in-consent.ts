import { Logger } from "@nestjs/common";
import { prisma } from "@saroh/database";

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
 * Keep the tick as the contact's WhatsApp consent. Never fails the booking
 * or order it came with: that is already made, so a failed write is logged
 * and the answer goes out. True when it was kept.
 */
export async function recordWhatsappOptIn(
    who: { organizationId: string; contactId: string },
    source: WhatsappOptInSource,
): Promise<boolean> {
    try {
        if (!(await whatsappConnected(who.organizationId))) return false;
        await prisma.consent.upsert({
            where: {
                contactId_channel: {
                    contactId: who.contactId,
                    channel: "WHATSAPP",
                },
            },
            create: {
                organizationId: who.organizationId,
                contactId: who.contactId,
                channel: "WHATSAPP",
                status: "GRANTED",
                source,
            },
            update: { status: "GRANTED", source },
        });
        return true;
    } catch (err) {
        logger.warn(
            `WhatsApp opt-in not kept for a contact of ${who.organizationId} (${source}): ${err instanceof Error ? err.name : "error"}`,
        );
        return false;
    }
}
