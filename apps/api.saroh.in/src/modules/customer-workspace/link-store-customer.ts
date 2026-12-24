import type { Prisma } from "@saroh/database";
import { linkPayingCustomer } from "@saroh/database";

import { reservedPhoneEmail } from "../contacts/contact-email";
import { bareIsIndianIn, contactsWithPhone } from "../orders/walk-in-customer";
import { emitWebhook } from "../outbound-webhooks/emitter";
import { normaliseEmail, normalisePhone } from "./duplicates";
import { contactHoldingEmail } from "./same-email-link";

/**
 * Every store customer is linked to a contact (DEC-316, owner 21 Dec 2026):
 *
 * 1. **by email**: the contact holding it, unless a site account would see
 *    more than it proved (`same-email-link.ts`); then "held" for staff;
 * 2. **else by phone**: when exactly one live contact of the business has
 *    it (compared as `duplicates.ts` `normalisePhone`: India's +91, 0091
 *    and trunk 0 read alike). Two or more is "several": left unlinked, never
 *    guessed. The one contact signing in on the site without having proved
 *    this phone is "held";
 * 3. **else a new contact**, with their email (C2's `linkPayingCustomer`)
 *    or, with only a phone, the `phone+…@phone.invalid` placeholder.
 *
 * Never on a name, and never a merge: two contacts stay two. A link made
 * by a match records what it matched on (`CustomerIdentityLink.matchedOn`,
 * EMAIL or PHONE), so the timeline can say "matched by her phone number";
 * a new contact's link has none. Placeholder emails are no email.
 *
 * A new contact emits `customer.created` in the same transaction. The
 * payment path runs it under a savepoint (`ensure-contact.ts`); the
 * backfill (`cli/customer-links.ts`) runs the same rule.
 */
export type StoreLinkOutcome =
    | "already-linked"
    | "email"
    | "phone"
    | "made"
    /** Two or more contacts have their phone: left unlinked. */
    | "several"
    /** A match a site account guards, or another transaction's: for staff. */
    | "held"
    /** No email and no phone: nobody to link. */
    | "skipped";

type Tx = Prisma.TransactionClient;

const blank = (v: string | null) => (v?.trim() ? v.trim() : null);

export async function linkStoreCustomer(
    tx: Tx,
    input: {
        organizationId: string;
        customerId: string;
        reason: "PAYMENT" | "BACKFILL";
    },
): Promise<StoreLinkOutcome> {
    const { organizationId, customerId, reason } = input;
    const linked = await tx.customerIdentityLink.findFirst({
        where: { customerId, organizationId },
        select: { id: true },
    });
    if (linked) return "already-linked";

    const customer = await tx.customer.findFirst({
        where: { id: customerId, organizationId },
        select: { email: true, phone: true, firstName: true, lastName: true },
    });
    if (!customer) return "skipped";
    const email = normaliseEmail(customer.email);
    // Outside India no number is read as Indian (security review, 23 Dec).
    const indian = await bareIsIndianIn(tx, organizationId);
    const key = normalisePhone(customer.phone, indian);

    const link = (contactId: string, matchedOn: "EMAIL" | "PHONE") =>
        tx.customerIdentityLink.createMany({
            data: [
                {
                    organizationId,
                    contactId,
                    customerId,
                    reason,
                    matchedOn,
                    linkedByUserId: null,
                },
            ],
            skipDuplicates: true,
        });

    if (email) {
        const holder = await contactHoldingEmail(tx, organizationId, email);
        if (holder === "held") return "held";
        if (holder !== "none") {
            await link(holder.contactId, "EMAIL");
            return "email";
        }
    }
    if (key) {
        const holders = await contactsWithPhone(
            tx,
            organizationId,
            key,
            indian,
        );
        if (holders.length > 1) return "several";
        if (holders[0]) {
            if (holders[0].guarded) return "held";
            await link(holders[0].id, "PHONE");
            return "phone";
        }
    }
    const created = async () => {
        const made = await tx.customerIdentityLink.findFirst({
            where: { organizationId, customerId },
            select: { contactId: true },
        });
        if (made) {
            await emitWebhook(tx, {
                organizationId,
                type: "customer.created",
                id: made.contactId,
            });
        }
        return "made" as const;
    };
    if (email) {
        const made = await linkPayingCustomer(
            tx,
            { organizationId, customerId, reason },
            normaliseEmail,
        );
        if (made === "made") return created();
        return made === "suggested" ? "held" : made;
    }
    if (!key) return "skipped";
    const contact = await tx.contact.create({
        data: {
            organizationId,
            email: reservedPhoneEmail(),
            firstName: blank(customer.firstName),
            lastName: blank(customer.lastName),
            phone: customer.phone,
            source: `store-customer:${customerId}`,
        },
        select: { id: true },
    });
    await tx.customerIdentityLink.create({
        data: {
            organizationId,
            contactId: contact.id,
            customerId,
            reason,
            linkedByUserId: null,
        },
        select: { id: true },
    });
    return created();
}
