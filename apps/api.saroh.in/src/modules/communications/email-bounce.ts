import type { Prisma } from "@saroh/database";

/** `Consent.source` when an address refused mail for good (`email-events.ts`). */
export const EMAIL_BOUNCE = "email-bounce";

/**
 * A bounce stops an address, not the person: call this when their email
 * changes, and mail flows to the new one. Their own opt-out, or a complaint,
 * is theirs and stays.
 */
export async function clearEmailBounce(
    tx: Pick<Prisma.TransactionClient, "consent">,
    contactId: string,
): Promise<void> {
    await tx.consent.deleteMany({
        where: {
            contactId,
            channel: "EMAIL",
            status: "REVOKED",
            source: EMAIL_BOUNCE,
        },
    });
}
