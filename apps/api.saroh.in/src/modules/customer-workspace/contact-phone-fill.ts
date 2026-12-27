import type { Prisma } from "@saroh/database";

import { resolveContactForWrite } from "./resolve-contact";

/**
 * A phone the customer gave themselves — on the booking page, or at the
 * site's checkout — fills their contact when it has none (UX-049). One the
 * business already has is never replaced from a customer's page.
 */

/** The phone to fill `current` with: the given one, trimmed, or null. */
export function phoneToFill(
    given: string | null | undefined,
    current: string | null | undefined,
): string | null {
    const phone = given?.trim();
    return phone && !current?.trim() ? phone : null;
}

/**
 * {@link phoneToFill} on a contact this transaction hasn't read: through
 * `resolveContactForWrite` (C9), so a write racing a merge fills the
 * survivor, and only while it still has no phone, so one staff gave
 * meanwhile stands. A contact seen to have a phone is left unlocked: every
 * checkout sends one, and the write lock would hold the contact against its
 * other readers until commit. Whether it was filled.
 */
export async function fillContactPhoneInTx(
    tx: Prisma.TransactionClient,
    organizationId: string,
    contactId: string,
    given: string | null | undefined,
): Promise<boolean> {
    const phone = phoneToFill(given, null);
    if (!phone) return false;
    const seen = await tx.contact.findFirst({
        where: { id: contactId, organizationId },
        select: { phone: true },
    });
    if (seen?.phone?.trim()) return false;
    const resolved = await resolveContactForWrite(
        tx,
        contactId,
        organizationId,
    );
    if (!resolved || resolved.removed) return false;
    const { count } = await tx.contact.updateMany({
        where: {
            id: resolved.id,
            organizationId,
            OR: [{ phone: null }, { phone: "" }],
        },
        // Typed by the customer: a sign-in never links on it (DEC-319).
        data: { phone, phoneTrusted: false },
    });
    return count > 0;
}
