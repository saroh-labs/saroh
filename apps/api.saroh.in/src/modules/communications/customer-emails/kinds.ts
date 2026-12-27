import type { ModuleKey } from "../../capabilities/module-keys";
import type { NoticeKind } from "../notice-settings";
import { NOTICE_MODULE, NOTICE_WORDS } from "../notice-settings";
import type { TransactionalTemplate } from "../transactional";
import type { EmailDetail } from "./defaults";
import { detailsWithSamples } from "./defaults";

/**
 * The emails a business's customers get, as Emails lists them (ADR-012,
 * DEC-303, plan unit U7): grouped by what the customer is doing, one row
 * per email the business thinks of as one, each with the messages it is
 * made of.
 *
 * A row with a switch is a `NoticeKind` (`notice-settings.ts`): its words,
 * its module and whether it is offered come from there, so a row whose
 * module is off is never listed (DEC-057). A row with no switch is always
 * on; its module, when it has one, hides it the same way.
 *
 * A message is a `TransactionalTemplate` (the `Message.template` it is sent
 * under, and the `EmailTemplate.kind` its edited words are saved under), or
 * the site sign-in code. One message may sit in two rows (a renewal invoice
 * IS an invoice email): it is one document, edited from either.
 */

/** What an email row is made of; see {@link EMAIL_GROUPS}. */
export type MessageKey = TransactionalTemplate | "SIGN_IN_CODE";

export interface EmailMessageDef {
    key: MessageKey;
    label: string;
    /**
     * Whether its words can be edited now: every message, but the sign-in
     * code only while the business's own service sends it (`asConnected`).
     */
    editable: boolean;
    /** The details its words can carry, with a sample for previews. */
    details: readonly EmailDetail[];
}

export interface EmailRowDef {
    key: string;
    label: string;
    /** When it goes, in the merchant's words. */
    goesWhen: string;
    /** Its switch; null: always on. */
    switch: NoticeKind | null;
    /** The module it belongs to, when it has one: off, and it isn't listed. */
    module: ModuleKey | null;
    messages: readonly EmailMessageDef[];
}

export interface EmailGroupDef {
    label: string;
    rows: readonly EmailRowDef[];
}

/** What each message is called. */
const MESSAGE_LABELS: Record<MessageKey, string> = {
    SIGN_IN_CODE: "Sign-in code",
    INVOICE_SENT: "Invoice sent",
    INVOICE_REMINDER: "Invoice reminder",
    INVOICE_PAYMENT_RECEIVED: "Payment receipt",
    BOOKING_CONFIRMED: "Booking confirmed",
    BOOKING_MOVED: "Booking moved",
    BOOKING_CANCELLED: "Booking cancelled",
    BOOKING_LAPSED: "Unpaid booking released",
    BOOKING_REMINDER: "Reminder a day before",
    BOOKING_REMINDER_SOON: "Reminder 2 hours before",
    BOOKING_REQUESTED: "Booking request received",
    BOOKING_REQUEST_DECLINED: "Booking request turned down",
    BOOKING_REQUEST_EXPIRED: "Booking request not confirmed in time",
    WAITLIST_OFFER: "A place opened up",
    BATCH_PLACE_OFFER: "A place opened in a batch",
    BATCH_JOIN_APPROVED: "Request to join a batch approved",
    BATCH_JOIN_DECLINED: "Request to join a batch turned down",
    BATCH_LEFT: "No longer in a batch",
    CHECK_IN: "After a check-in",
    WAITLIST_CLASS_CANCELLED: "Class cancelled, to those waiting",
    COURSE_ENROLLED: "Enrolled in a course",
    COURSE_CANCELLED: "Enrolment cancelled",
    PACK_LOW: "One credit left",
    PACK_EXPIRING: "Credits expiring",
    ORDER_PLACED: "Order placed",
    ORDER_READY: "Order ready",
    ORDER_HANDED_OVER: "Order handed over",
    REVIEW_INVITATION: "How was your order?",
    ORDER_DELIVERED: "Order delivered",
    ORDER_SENT: "Order sent",
    ORDER_TRACKING: "Tracking added",
    BACK_IN_STOCK_WAITING: "On the list",
    BACK_IN_STOCK: "Back in stock",
    AUTOPAY_FAILED: "Autopay charge failed",
    AUTOPAY_PRE_DEBIT: "Autopay debit tomorrow",
    AUTOPAY_SET_UP_LINK: "Turn on autopay",
    AUTOPAY_CANCELLED: "Autopay turned off",
    REFUND_SENT: "Refund sent",
    MEMBERSHIP_JOINED: "Joined",
    MEMBERSHIP_PAUSED: "Paused",
    MEMBERSHIP_RESUMED: "Resumed",
    MEMBERSHIP_PLAN_CHANGED: "Plan changed",
    MEMBERSHIP_CANCELLED: "Cancelled",
    MEMBERSHIP_KEPT: "Cancellation withdrawn",
    MEMBERSHIP_ENDING: "Ending in 7 days",
    THREAD_REPLY: "Your reply",
    ENQUIRY_RECEIVED: "We got your message",
};

/** The messages a row is made of, each editable, with its details. */
function messages(...keys: MessageKey[]): EmailMessageDef[] {
    return keys.map((key) => ({
        key,
        label: MESSAGE_LABELS[key],
        editable: true,
        details: detailsWithSamples(key, "INR"),
    }));
}

/** A row behind a switch: its words and module from `notice-settings.ts`. */
function switched(kind: NoticeKind, ...keys: MessageKey[]): EmailRowDef {
    return {
        key: kind,
        label: NOTICE_WORDS[kind].label,
        goesWhen: NOTICE_WORDS[kind].says,
        switch: kind,
        module: NOTICE_MODULE[kind],
        messages: messages(...keys),
    };
}

function alwaysOn(
    key: string,
    label: string,
    goesWhen: string,
    module: ModuleKey | null,
    ...keys: MessageKey[]
): EmailRowDef {
    return {
        key,
        label,
        goesWhen,
        switch: null,
        module,
        messages: messages(...keys),
    };
}

export const EMAIL_GROUPS: readonly EmailGroupDef[] = [
    {
        label: "Signing in",
        rows: [
            alwaysOn(
                "SIGN_IN_CODE",
                "Sign-in codes",
                "A customer asks for a code to sign in on your site.",
                null,
                "SIGN_IN_CODE",
            ),
        ],
    },
    {
        label: "Bookings and classes",
        rows: [
            alwaysOn(
                "BOOKING",
                "Booking confirmed, moved or cancelled",
                "A booking is requested, confirmed, moved or cancelled, a request is turned down or not confirmed in time, an unpaid one is released, or a place opens up for someone waiting.",
                "APPOINTMENTS",
                "BOOKING_REQUESTED",
                "BOOKING_REQUEST_DECLINED",
                "BOOKING_REQUEST_EXPIRED",
                "BOOKING_CONFIRMED",
                "BOOKING_MOVED",
                "BOOKING_CANCELLED",
                "BOOKING_LAPSED",
                "WAITLIST_OFFER",
                "WAITLIST_CLASS_CANCELLED",
                "BATCH_PLACE_OFFER",
                "BATCH_JOIN_APPROVED",
                "BATCH_JOIN_DECLINED",
                "BATCH_LEFT",
            ),
            alwaysOn(
                "CHECK_IN",
                "After a check-in",
                "A member checks in, when Check-in settings say to email them: after every check-in, or only when their membership has ended.",
                "APPOINTMENTS",
                "CHECK_IN",
            ),
            switched("REMINDER_DAY_BEFORE", "BOOKING_REMINDER"),
            switched("REMINDER_SOON", "BOOKING_REMINDER_SOON"),
            switched("COURSE", "COURSE_ENROLLED", "COURSE_CANCELLED"),
            switched("PACK_CREDITS", "PACK_LOW", "PACK_EXPIRING"),
        ],
    },
    {
        label: "Orders",
        rows: [
            alwaysOn(
                "ORDER_STEPS",
                "Order steps",
                "An order is placed, ready and handed over, and the customer is asked how it was.",
                "COMMERCE",
                "ORDER_PLACED",
                "ORDER_READY",
                "ORDER_HANDED_OVER",
                "REVIEW_INVITATION",
            ),
            switched(
                "ORDER_DELIVERY",
                "ORDER_DELIVERED",
                "ORDER_SENT",
                "ORDER_TRACKING",
            ),
            switched("BACK_IN_STOCK", "BACK_IN_STOCK_WAITING", "BACK_IN_STOCK"),
        ],
    },
    {
        label: "Invoices and payments",
        rows: [
            alwaysOn(
                "INVOICE",
                "Invoices and receipts",
                "You send an invoice or a reminder, a payment comes in, or autopay is set up, turned off or about to take a payment.",
                null,
                "INVOICE_SENT",
                "INVOICE_REMINDER",
                "INVOICE_PAYMENT_RECEIVED",
                "AUTOPAY_SET_UP_LINK",
                "AUTOPAY_CANCELLED",
                "AUTOPAY_PRE_DEBIT",
            ),
            // The same email as "Invoice sent": one document.
            switched("RENEWAL_INVOICE", "INVOICE_SENT"),
            switched("AUTOPAY_FAILED", "AUTOPAY_FAILED"),
            switched("REFUND", "REFUND_SENT"),
            // The same email as "Invoice reminder": one document.
            switched("OVERDUE_REMINDERS", "INVOICE_REMINDER"),
        ],
    },
    {
        label: "Memberships",
        rows: [
            switched(
                "MEMBERSHIP",
                "MEMBERSHIP_JOINED",
                "MEMBERSHIP_PAUSED",
                "MEMBERSHIP_RESUMED",
                "MEMBERSHIP_PLAN_CHANGED",
                "MEMBERSHIP_CANCELLED",
                "MEMBERSHIP_KEPT",
                "MEMBERSHIP_ENDING",
            ),
        ],
    },
    {
        label: "Messages",
        rows: [
            switched("TEAM_REPLY", "THREAD_REPLY"),
            switched("ENQUIRY_REPLY", "ENQUIRY_RECEIVED"),
        ],
    },
];

/** A row by its key, with the group it sits in. */
export function emailRow(key: string): EmailRowDef | null {
    for (const g of EMAIL_GROUPS) {
        const row = g.rows.find((r) => r.key === key);
        if (row) return row;
    }
    return null;
}

/**
 * A row as this business has it now. A sign-in code goes in the business's
 * words only while its own email service sends it; without one Saroh sends
 * it in Saroh's words (owner, 16 Dec), so it is look-only.
 */
export function asConnected(
    row: EmailRowDef,
    emailConnected: boolean,
): EmailRowDef {
    if (emailConnected) return row;
    return {
        ...row,
        messages: row.messages.map((m) =>
            m.key === "SIGN_IN_CODE" ? { ...m, editable: false } : m,
        ),
    };
}
