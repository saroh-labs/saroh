import { ConflictException } from "@nestjs/common";
import { prisma } from "@saroh/database";

import { clearEmailBounce, EMAIL_BOUNCE } from "./email-bounce";

/**
 * Stops the customer made themselves: their site account's switch, Meta's
 * Stop on offers, and a complaint about an email. The team can record a
 * "no" any time, but never turns one of these back into a "yes" (DEC-305's
 * rule for email stops, applied to every channel). A bounce isn't one: the
 * address failed, nobody asked to stop.
 */
const CUSTOMER_STOP_SOURCES: readonly string[] = [
    "site-account",
    "whatsapp_user_preferences",
    "email-complaint",
];

/** They stopped it themselves: only they can turn it back on. */
export function isCustomerStop(row: {
    status: string;
    source: string | null;
}): boolean {
    return (
        row.status === "REVOKED" &&
        CUSTOMER_STOP_SOURCES.includes(row.source ?? "")
    );
}

/**
 * The team's yes or no for one of the business's own contacts, the one rule
 * for every screen that records it (the customer page and the lead page).
 * The caller has checked the role and that the contact is the business's.
 * A stop the customer made themselves is a 409; a bounce is only cleared;
 * and lifting a stop of every email leaves offers stopped (DEC-324).
 */
export async function recordTeamConsent(input: {
    organizationId: string;
    contactId: string;
    channel: string;
    status: "GRANTED" | "REVOKED";
    source: string | null;
}): Promise<void> {
    const { organizationId, contactId, channel, status, source } = input;
    const where = { contactId_channel: { contactId, channel } };
    await prisma.$transaction(async (tx) => {
        const current = await tx.consent.findUnique({
            where,
            select: { status: true, source: true },
        });
        if (current?.status === status) return;
        if (current && isCustomerStop(current)) {
            throw new ConflictException(
                "They stopped these themselves. Only they can turn them back on.",
            );
        }
        if (channel === "EMAIL" && current?.status === "REVOKED") {
            if (current.source === EMAIL_BOUNCE) {
                // Nobody said yes to anything: the stop goes, that's all.
                await clearEmailBounce(tx, contactId);
                return;
            }
            // Offers stopped with everything else: they stay stopped
            // until someone turns them on, unless already answered.
            await tx.consent.createMany({
                data: [
                    {
                        organizationId,
                        contactId,
                        channel: "EMAIL_MARKETING",
                        status: "REVOKED",
                        source: current.source,
                    },
                ],
                skipDuplicates: true,
            });
        }
        await tx.consent.upsert({
            where,
            create: { organizationId, contactId, channel, status, source },
            update: { status, source },
        });
    });
}
