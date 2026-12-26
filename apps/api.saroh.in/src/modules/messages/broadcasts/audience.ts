import type { Prisma } from "@saroh/database";
import { prisma } from "@saroh/database";

import { stoppedNumbers } from "../opt-in-consent";

/**
 * Who a broadcast can go to (WA4, DEC-306): a list of the business's
 * customers, and of those only the ones who said yes to WhatsApp
 * (`Consent(WHATSAPP)=GRANTED`), haven't stopped offers
 * (`WHATSAPP_MARKETING` not REVOKED) and have an E.164 number.
 */
export const AUDIENCE_KINDS = ["ALL", "RECENT"] as const;
export type AudienceKind = (typeof AUDIENCE_KINDS)[number];

export const AUDIENCE_LABELS: Record<AudienceKind, string> = {
    ALL: "Everyone who said yes",
    RECENT: "Came in the last 60 days",
};

export type SkipReason = "no_consent" | "stopped" | "no_phone";

export interface AudiencePerson {
    contactId: string;
    phone: string;
    firstName: string | null;
}

export interface Audience {
    people: AudiencePerson[];
    skipped: { contactId: string; reason: SkipReason }[];
}

const E164 = /^\+[1-9]\d{7,14}$/;
const RECENT_DAYS = 60;

export async function resolveAudience(
    organizationId: string,
    kind: AudienceKind,
    now: Date,
): Promise<Audience> {
    const where: Prisma.ContactWhereInput = {
        organizationId,
        mergedIntoId: null,
        removedAt: null,
    };
    if (kind === "RECENT") {
        where.bookings = {
            some: {
                status: { not: "CANCELLED" },
                startAt: {
                    gte: new Date(now.getTime() - RECENT_DAYS * 86_400_000),
                    lte: now,
                },
            },
        };
    }
    const contacts = await prisma.contact.findMany({
        where,
        select: {
            id: true,
            phone: true,
            phoneTrusted: true,
            firstName: true,
            consents: {
                where: { channel: { in: ["WHATSAPP", "WHATSAPP_MARKETING"] } },
                select: { channel: true, status: true },
            },
        },
        orderBy: { id: "asc" },
    });
    const stopped = await stoppedNumbers(prisma, organizationId, true);
    const out: Audience = { people: [], skipped: [] };
    for (const c of contacts) {
        const phone = c.phone ?? "";
        const said = (ch: string) =>
            c.consents.find((x) => x.channel === ch)?.status;
        const reason: SkipReason | null =
            said("WHATSAPP") !== "GRANTED"
                ? "no_consent"
                : said("WHATSAPP_MARKETING") === "REVOKED" ||
                    (!c.phoneTrusted && stopped(phone))
                  ? "stopped"
                  : !E164.test(phone)
                    ? "no_phone"
                    : null;
        if (reason) out.skipped.push({ contactId: c.id, reason });
        else
            out.people.push({
                contactId: c.id,
                phone,
                firstName: c.firstName,
            });
    }
    return out;
}

/**
 * Whether a broadcast's queued message may still leave, read again just
 * before the send (a broadcast can take days to go out): the broadcast not
 * cancelled, and its person still saying yes to WhatsApp and not having
 * stopped offers since the list was made. Null: send it.
 */
export async function broadcastSendRefusal(
    organizationId: string,
    messageId: string,
): Promise<SkipReason | "cancelled" | null> {
    const r = await prisma.broadcastRecipient.findFirst({
        where: { organizationId, messageId },
        select: {
            broadcast: { select: { status: true } },
            contact: {
                select: {
                    phone: true,
                    phoneTrusted: true,
                    consents: {
                        where: {
                            channel: { in: ["WHATSAPP", "WHATSAPP_MARKETING"] },
                        },
                        select: { channel: true, status: true },
                    },
                },
            },
        },
    });
    if (!r || r.broadcast.status === "CANCELLED") return "cancelled";
    const said = (ch: string) =>
        r.contact.consents.find((x) => x.channel === ch)?.status;
    if (said("WHATSAPP") !== "GRANTED") return "no_consent";
    if (said("WHATSAPP_MARKETING") === "REVOKED") return "stopped";
    if (!r.contact.phoneTrusted) {
        const stopped = await stoppedNumbers(prisma, organizationId, true);
        if (stopped(r.contact.phone)) return "stopped";
    }
    return null;
}
