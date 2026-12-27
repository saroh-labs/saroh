import type { Prisma } from "@saroh/database";
import { DateTime } from "luxon";

import { membershipNamed } from "../../../common/membership-name";
import { dayWords, isTimeZone, timeWords } from "../../../common/words-format";
import { reminderSettings } from "../../bookings/reminder-settings";
import { bookingLinkPath, signBookingLink } from "../booking-link";
import type { CustomerNotifyPayload } from "../customer-notify-queue";
import { contactSiteOrigin } from "../notice-link";
import { siteCodeSecret } from "../site-secrets";
import type { NoticeSubject } from "./notice";
import { businessName, defineNotice, firstWord, safeLink } from "./notice";

/**
 * A reminder before a booking (DEC-314, boards FD-VG3-2A, FD-VG3-3): a day
 * before (BOOKING_REMINDER) or 2 hours before (BOOKING_REMINDER_SOON),
 * queued by the sweep (`bookings/booking-remind.handler.ts`), each behind
 * its own switch, in the business's voice.
 *
 * What it shows is the business's choice (`bookings/reminder-settings.ts`):
 * the address with a map link, the coach, a line it writes, Move and
 * Cancel on a signed link for this one booking (or the booking's page in
 * the account, behind a sign-in code), and the free-cancel rule from the
 * deadline fixed when it was booked. Read again when it goes: a booking
 * cancelled, started or marked since tells nobody.
 */

export type BookingReminderKind = "BOOKING_REMINDER" | "BOOKING_REMINDER_SOON";

export interface BookingReminderVars {
    business: string;
    firstName: string | null;
    service: string;
    /** The coach or the person it is with, when the business shows it. */
    staff: string | null;
    isClass: boolean;
    startAt: Date;
    endAt: Date;
    timeZone: string;
    /** When the reminder was written: "Today" and "Tomorrow" count from it. */
    sentAt: Date;
    /** The free-cancel deadline fixed at booking; null: no rule. */
    freeUntil: Date | null;
    /** Past the deadline already. */
    late: boolean;
    /** Late, and the business hides Cancel then. */
    hideCancel: boolean;
    /** Signed link (LINK) or the account page behind a sign-in code (CODE). */
    links: "LINK" | "CODE";
    /** The business's site is there to open the link on. */
    onSite: boolean;
    address: string | null;
    ownLine: string | null;
    /** How it is paid, in words, when it uses a membership or a pack. */
    paidWith: string | null;
    /** The booking's page in the account (CODE), put in at send time. */
    link?: string | null;
}

export interface BookingReminderNotice {
    kind: BookingReminderKind;
    reminder: BookingReminderVars;
}

type Tx = Prisma.TransactionClient;

function zoneOf(r: BookingReminderVars): string {
    return isTimeZone(r.timeZone) ? r.timeZone : "UTC";
}

/** "Today", "Tomorrow" or "Tue 23 Dec", from when it was written. */
export function dayFrom(at: Date, r: BookingReminderVars): string {
    const zone = zoneOf(r);
    const day = DateTime.fromJSDate(at, { zone }).startOf("day");
    const today = DateTime.fromJSDate(r.sentAt, { zone }).startOf("day");
    const diff = Math.round(day.diff(today, "days").days);
    if (diff === 0) return "today";
    if (diff === 1) return "tomorrow";
    return dayWords(at, zone, { weekday: true });
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "tomorrow, 6:30 am", inside a sentence. */
export function reminderWhenInline(r: BookingReminderVars): string {
    return `${dayFrom(r.startAt, r)}, ${timeWords(r.startAt, zoneOf(r))}`;
}

/** "Tomorrow, 6:30 am". */
export function reminderWhen(r: BookingReminderVars): string {
    return capital(reminderWhenInline(r));
}

/** "6:30 pm today": the free-cancel time, from when it was written. */
export function freeUntilWords(r: BookingReminderVars): string | null {
    if (!r.freeUntil) return null;
    return `${timeWords(r.freeUntil, zoneOf(r))} ${dayFrom(r.freeUntil, r)}`;
}

/** "Tue 23 Dec, 6:30 to 7:30 am". */
export function spanWords(r: BookingReminderVars): string {
    const zone = zoneOf(r);
    const from = timeWords(r.startAt, zone);
    const to = timeWords(r.endAt, zone);
    const sameHalf = from.slice(-2) === to.slice(-2);
    return `${dayWords(r.startAt, zone, { weekday: true })}, ${sameHalf ? from.slice(0, -3) : from} to ${to}`;
}

/** What the free-cancel rule says now, or null when there is none to say. */
export function ruleLine(r: BookingReminderVars): string | null {
    const until = freeUntilWords(r);
    if (!until) return null;
    const used = r.isClass
        ? "the class counts as used"
        : "it is charged in full";
    if (!r.late) {
        return `Free to move or cancel until ${until}. After that ${used}.`;
    }
    return r.hideCancel
        ? `It is past the free-cancel time, so ${used}. If you can't come, send us a message.`
        : `It is past the free-cancel time, so ${used}. If you can't come, freeing your place still lets someone else have it.`;
}

/** The thread's sentence and the email's lead. Plain text. */
export function reminderSentence(
    kind: BookingReminderKind,
    r: BookingReminderVars,
): string {
    const withWhom = r.staff ? ` with ${r.staff}` : "";
    const zone = zoneOf(r);
    const head =
        kind === "BOOKING_REMINDER_SOON"
            ? `Your ${r.service}${withWhom} starts at ${timeWords(r.startAt, zone)} ${dayFrom(r.startAt, r)}.`
            : `A reminder of your ${r.service}${withWhom}, ${dayFrom(r.startAt, r)} at ${timeWords(r.startAt, zone)}.`;
    const rule = ruleLine(r);
    return [head, rule, r.ownLine].filter(Boolean).join(" ");
}

/** The buttons the signed link opens, each to its own page. */
export function reminderActions(
    r: BookingReminderVars,
): { label: string; query: string; detail: string }[] {
    if (r.links !== "LINK" || !r.onSite) return [];
    if (r.late) {
        return r.hideCancel
            ? []
            : [
                  {
                      label: "I can't come: free up my place",
                      query: "do=cancel",
                      detail: "freeUpLink",
                  },
              ];
    }
    return [
        { label: "Move to another time", query: "do=move", detail: "moveLink" },
        { label: "Cancel my place", query: "do=cancel", detail: "cancelLink" },
    ];
}

export function mapLink(address: string | null): string | null {
    return address
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
        : null;
}

export const bookingReminderNotice = defineNotice<BookingReminderNotice>({
    // Each kind has its own switch; `settingOf` picks it.
    setting: "REMINDER_DAY_BEFORE",
    settingOf: (kind) =>
        kind === "BOOKING_REMINDER_SOON"
            ? "REMINDER_SOON"
            : "REMINDER_DAY_BEFORE",
    // One stop for both: "Stop reminder emails".
    stopKind: "REMINDER_DAY_BEFORE",
    load: (tx, organizationId, payload, now) =>
        loadReminder(tx, organizationId, payload, now),
    sentence: ({ kind, reminder }) => reminderSentence(kind, reminder),
    subject: ({ reminder: r }) =>
        `${reminderWhen(r)}: ${r.service} at ${r.business}`,
    names: ({ reminder }) => ({
        business: reminder.business,
        firstName: reminder.firstName,
    }),
    list: ({ reminder: r }) => ({
        lead: "Your place:",
        items: [
            `${r.isClass ? "Class" : "Session"}: ${r.service}`,
            `When: ${spanWords(r)}`,
            ...(r.staff ? [`${r.isClass ? "Coach" : "With"}: ${r.staff}`] : []),
            ...(r.address ? [`Where: ${r.address}`] : []),
            ...(r.paidWith ? [`Paid with: ${r.paidWith}`] : []),
        ],
    }),
    links: ({ reminder: r }) =>
        r.address ? [{ lead: "Get directions:", url: mapLink(r.address) }] : [],
    // The list, the map and the way back follow the buttons.
    backLink: ({ reminder: r }) =>
        r.links === "CODE"
            ? {
                  lead: "See, move or cancel your booking (we'll send you a sign-in code):",
                  url: safeLink(r.link),
              }
            : null,
    withLink: (vars, link) => ({
        ...vars,
        reminder: { ...vars.reminder, link },
    }),
    secretLink: {
        lead: ({ reminder: r }) =>
            reminderActions(r).length > 0
                ? "Buttons not working? Open your booking:"
                : null,
        actions: ({ reminder: r }) => reminderActions(r),
        make: async (tx, organizationId, subject) => {
            const origin = subject.contactId
                ? await contactSiteOrigin(tx, organizationId, subject.contactId)
                : null;
            if (!origin || !subject.bookingId) {
                throw new Error("booking reminder: no site to link to");
            }
            return `${origin}${bookingLinkPath(signBookingLink(siteCodeSecret(), subject.bookingId))}`;
        },
    },
});

async function loadReminder(
    tx: Tx,
    organizationId: string,
    payload: CustomerNotifyPayload,
    now: Date,
): Promise<NoticeSubject<BookingReminderNotice> | null> {
    const kind = payload.kind;
    if (
        (kind !== "BOOKING_REMINDER" && kind !== "BOOKING_REMINDER_SOON") ||
        !payload.bookingId
    ) {
        return null;
    }
    const b = await tx.booking.findFirst({
        where: { id: payload.bookingId, organizationId },
        select: {
            id: true,
            status: true,
            outcome: true,
            startAt: true,
            endAt: true,
            timezone: true,
            contactId: true,
            bookerName: true,
            courseEnrollmentId: true,
            freeCancelUntil: true,
            paidWith: true,
            service: { select: { name: true, capacity: true } },
            staff: { select: { name: true } },
            contact: { select: { firstName: true } },
            subscription: { select: { plan: { select: { name: true } } } },
        },
    });
    // Cancelled, started, marked or a course's session since: nothing to say.
    if (
        !b?.contactId ||
        b.status !== "CONFIRMED" ||
        b.outcome !== null ||
        b.courseEnrollmentId !== null ||
        b.startAt.getTime() <= now.getTime()
    ) {
        return null;
    }
    const [settings, profile, origin] = await Promise.all([
        reminderSettings(tx, organizationId),
        tx.businessProfile.findUnique({
            where: { organizationId },
            select: { addressLine1: true, addressLine2: true, city: true },
        }),
        contactSiteOrigin(tx, organizationId, b.contactId).catch(() => null),
    ]);
    const address = settings.showAddress
        ? [profile?.addressLine1, profile?.addressLine2, profile?.city]
              .map((x) => x?.trim())
              .filter(Boolean)
              .join(", ") || null
        : null;
    const late =
        b.freeCancelUntil !== null &&
        now.getTime() > b.freeCancelUntil.getTime();
    return {
        contactId: b.contactId,
        bookingId: b.id,
        vars: {
            kind,
            reminder: {
                business: await businessName(tx, organizationId),
                firstName:
                    firstWord(b.contact?.firstName) ?? firstWord(b.bookerName),
                service: b.service.name,
                staff: settings.showCoach ? (b.staff?.name ?? null) : null,
                isClass: b.service.capacity > 1,
                startAt: b.startAt,
                endAt: b.endAt,
                timeZone: b.timezone,
                sentAt: now,
                freeUntil: b.freeCancelUntil,
                late,
                hideCancel: late && settings.afterFreeCancel === "HIDE",
                links: settings.links,
                onSite: origin !== null,
                address,
                ownLine:
                    settings.showOwnLine && settings.ownLine
                        ? settings.ownLine
                        : null,
                paidWith:
                    b.paidWith === "MEMBERSHIP" && b.subscription
                        ? membershipNamed(b.subscription.plan.name)
                        : b.paidWith === "PACK"
                          ? "Class pack"
                          : null,
            },
        },
    };
}
