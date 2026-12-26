import { prisma } from "@saroh/database";
import { isEmail } from "class-validator";

import { cleanBusinessName } from "../site-accounts/sender-name";

/**
 * Who a business's customer emails say they are from (ADR-012, DEC-303):
 * the display name before its email service's address, and where replies
 * go. Stored in `CustomerEmailSender` only once the business chooses; a
 * null field falls back to the business's name (cleaned for a header) and
 * its contact email, when that is a valid address.
 */
export interface EmailSender {
    /** The display name; null when nothing usable is left. */
    fromName: string | null;
    fromNameIsDefault: boolean;
    /** Where replies go; null sends none (replies go to the From address). */
    replyTo: string | null;
    replyToIsDefault: boolean;
}

/** The longest reply-to address kept (RFC 5321's path limit). */
export const MAX_REPLY_TO = 254;

/** A display name as typed, made safe for a header; "" when nothing is left. */
export function cleanFromName(name: string): string {
    return cleanBusinessName(name, "");
}

/** A reply-to as typed, trimmed and lower-cased; null unless a valid email. */
export function cleanReplyTo(
    address: string | null | undefined,
): string | null {
    const trimmed = address?.trim().toLowerCase() ?? "";
    return trimmed.length <= MAX_REPLY_TO && isEmail(trimmed) ? trimmed : null;
}

/** The stored choices beside the defaults they fall back to. */
export function effectiveSender(
    stored: { fromName: string | null; replyTo: string | null } | null,
    business: { name: string | null; contactEmail: string | null },
): EmailSender {
    const storedName = stored?.fromName ? cleanFromName(stored.fromName) : "";
    const storedReply = cleanReplyTo(stored?.replyTo);
    return {
        fromName: storedName || cleanFromName(business.name ?? "") || null,
        fromNameIsDefault: !storedName,
        replyTo: storedReply ?? cleanReplyTo(business.contactEmail),
        replyToIsDefault: !storedReply,
    };
}

/** The business's sender as its emails go out now. */
export async function emailSender(
    organizationId: string,
): Promise<EmailSender> {
    const [stored, org, profile] = await Promise.all([
        prisma.customerEmailSender.findUnique({
            where: { organizationId },
            select: { fromName: true, replyTo: true },
        }),
        prisma.organization.findUnique({
            where: { id: organizationId },
            select: { name: true },
        }),
        prisma.businessProfile.findUnique({
            where: { organizationId },
            select: { contactEmail: true },
        }),
    ]);
    return effectiveSender(stored, {
        name: org?.name ?? null,
        contactEmail: profile?.contactEmail ?? null,
    });
}

/**
 * Save the business's choice. `undefined` leaves a field as it is; null or
 * "" puts it back to the default. Values must already be clean
 * ({@link cleanFromName}, {@link cleanReplyTo}). A row with nothing chosen
 * is removed, so "back to the defaults" leaves none.
 */
export async function writeEmailSender(
    organizationId: string,
    userId: string,
    change: { fromName?: string | null; replyTo?: string | null },
): Promise<EmailSender> {
    const current = await prisma.customerEmailSender.findUnique({
        where: { organizationId },
        select: { fromName: true, replyTo: true },
    });
    const next = {
        fromName:
            change.fromName === undefined
                ? (current?.fromName ?? null)
                : change.fromName === ""
                  ? null
                  : change.fromName,
        replyTo:
            change.replyTo === undefined
                ? (current?.replyTo ?? null)
                : change.replyTo === ""
                  ? null
                  : change.replyTo,
    };
    if (!next.fromName && !next.replyTo) {
        await prisma.customerEmailSender.deleteMany({
            where: { organizationId },
        });
    } else {
        await prisma.customerEmailSender.upsert({
            where: { organizationId },
            create: { organizationId, ...next, updatedByUserId: userId },
            update: { ...next, updatedByUserId: userId },
        });
    }
    return emailSender(organizationId);
}
