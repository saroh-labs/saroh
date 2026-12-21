import type { Prisma } from "@saroh/database";

import { sameText } from "../../common/same-text";
import { resolveContact } from "./resolve-contact";

/**
 * The contact a store customer's email links them to (DEC-316, which
 * replaces DEC-055's per-storefront switch and C2's "suggest, never link").
 *
 * A contact holding the email takes the link, whoever made it, unless a
 * site account would then see more than it proved (DEC-049):
 *
 * - a contact removed for privacy (C11) is never a target; a tombstone
 *   resolves to its survivor through C9's `resolveContact`, which holds the
 *   row FOR SHARE against a merge until the transaction ends;
 * - a contact with a site account takes the link only when its email is
 *   verified: the link puts this customer's orders in front of whoever
 *   signs in as the contact;
 * - someone signing in with this email on another contact (A4's separate
 *   contact), or a site account holding it with no contact holding it,
 *   means which of the two this customer is, staff decide.
 *
 * Any of those is "held": the customer stays unlinked and the pair is
 * suggested to staff, as before. `link-store-customer.ts` is the one caller.
 */
export type EmailHolder = { contactId: string } | "none" | "held";

/** `email` is already normalised (`duplicates.ts` `normaliseEmail`). */
export async function contactHoldingEmail(
    tx: Prisma.TransactionClient,
    organizationId: string,
    email: string,
): Promise<EmailHolder> {
    const holder = await tx.contact.findFirst({
        where: { organizationId, email: sameText(email) },
        select: { id: true },
    });
    if (!holder) {
        const account = await tx.customerAccount.findFirst({
            where: { organizationId, email, status: { not: "REMOVED" } },
            select: { id: true },
        });
        return account ? "held" : "none";
    }

    const resolved = await resolveContact(tx, holder.id, organizationId);
    if (!resolved) return "none";
    if (resolved.removed) return "held";

    const target = await tx.contact.findUniqueOrThrow({
        where: { id: resolved.id },
        select: {
            emailVerifiedAt: true,
            removedAt: true,
            customerAccounts: {
                where: { status: { in: ["ACTIVE", "BLOCKED"] } },
                select: { id: true },
            },
        },
    });
    if (target.removedAt) return "held";
    if (target.customerAccounts.length > 0 && !target.emailVerifiedAt) {
        return "held";
    }
    const elsewhere = await tx.customerAccount.findFirst({
        where: {
            organizationId,
            email,
            status: { not: "REMOVED" },
            contactId: { not: resolved.id },
        },
        select: { id: true },
    });
    if (elsewhere) return "held";
    return { contactId: resolved.id };
}
