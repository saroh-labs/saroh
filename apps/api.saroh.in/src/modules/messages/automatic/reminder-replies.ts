import type { Prisma } from "@saroh/database";

import { reminderSettings } from "../../bookings/reminder-settings";
import {
    bookingLinkPath,
    signBookingLink,
} from "../../site-accounts/booking-link";
import { contactSiteOrigin, noticeLink } from "../../site-accounts/notice-link";
import { siteCodeSecret } from "../../site-accounts/site-secrets";
import { queueSend } from "../send/queue";

type Tx = Prisma.TransactionClient;

/** The reminder templates' quick replies (board FD-VG4-B). */
export const COMING_REPLY = "I'm coming";
export const CANT_REPLY = "Can't make it";

/** A reminder's WhatsApp copy: `reminder:<stage>:<bookingId>:<contactId>`. */
const REMINDER_KEY = /^reminder:(24h|2h):([a-z0-9]{8,40}):/;

export type ReminderReply = "coming" | "cant" | null;

/** Which quick reply a button's words are, if either. */
export function replyOf(words: string | null): ReminderReply {
    const w = (words ?? "").trim().toLowerCase().replace(/[’']/g, "'");
    if (w === COMING_REPLY.toLowerCase()) return "coming";
    if (w === CANT_REPLY.toLowerCase()) return "cant";
    return null;
}

/**
 * A member pressed a quick reply under a reminder's WhatsApp copy (DEC-314,
 * VG3 notes decision 10), on the inbound message's transaction:
 * - "I'm coming" marks the seat Coming (`Booking.comingAt`) for the desk;
 * - "Can't make it" stays in the Inbox thread, and is answered once with
 *   the way to move or cancel: the reply opened the 24-hour window, so a
 *   plain message may go.
 * Anything else, or a reply to another message, does nothing. Never throws
 * on what it can't find.
 */
export async function applyReminderReply(
    tx: Tx,
    p: {
        organizationId: string;
        conversationId: string;
        /** The wamid the button was under (`context.id`). */
        contextId: string;
        words: string | null;
        at: Date;
    },
): Promise<ReminderReply> {
    const reply = replyOf(p.words);
    if (!reply || !p.contextId) return null;
    const sent = await tx.conversationMessage.findFirst({
        where: {
            organizationId: p.organizationId,
            // Only a reminder sent in this thread: a wamid from another
            // chat never marks someone else's seat (review L4).
            conversationId: p.conversationId,
            externalId: p.contextId,
            direction: "OUT",
            source: "NOTICE",
        },
        select: { noticeKey: true },
    });
    const m = REMINDER_KEY.exec(sent?.noticeKey ?? "");
    if (!m) return null;
    const bookingId = m[2];
    const booking = await tx.booking.findFirst({
        where: {
            id: bookingId,
            organizationId: p.organizationId,
            status: "CONFIRMED",
        },
        select: { id: true, contactId: true, startAt: true },
    });
    if (!booking?.contactId || booking.startAt <= p.at) return null;
    if (reply === "coming") {
        await tx.booking.update({
            where: { id: booking.id },
            data: { comingAt: p.at },
        });
        return reply;
    }
    const link = await moveOrCancelLink(
        tx,
        p.organizationId,
        booking.id,
        booking.contactId,
    );
    const body = link
        ? `No problem. You can move or cancel your place here: ${link}`
        : "No problem. Thanks for letting us know.";
    const made = await tx.conversationMessage.createManyAndReturn({
        data: [
            {
                organizationId: p.organizationId,
                conversationId: p.conversationId,
                direction: "OUT",
                kind: "TEXT",
                body,
                status: "QUEUED",
                source: "NOTICE",
                // Once per reminder: a second press says nothing more.
                noticeKey: `${sent?.noticeKey}:cant`,
                createdAt: p.at,
            },
        ],
        skipDuplicates: true,
        select: { id: true },
    });
    if (made.length > 0) {
        await queueSend(tx, {
            organizationId: p.organizationId,
            conversationMessageId: made[0].id,
        });
    }
    return reply;
}

/**
 * The reminder's own way to move or cancel: the signed link for this one
 * booking, or the booking's page in the account when the business asks
 * for a sign-in code. Null with no site.
 */
async function moveOrCancelLink(
    tx: Tx,
    organizationId: string,
    bookingId: string,
    contactId: string,
): Promise<string | null> {
    const settings = await reminderSettings(tx, organizationId);
    if (settings.links === "CODE") {
        return noticeLink(tx, organizationId, {
            kind: "BOOKING_REMINDER",
            contactId,
            bookingId,
        });
    }
    const origin = await contactSiteOrigin(tx, organizationId, contactId).catch(
        () => null,
    );
    return origin
        ? `${origin}${bookingLinkPath(signBookingLink(siteCodeSecret(), bookingId))}`
        : null;
}
