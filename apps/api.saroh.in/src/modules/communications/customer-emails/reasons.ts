import type { MessageKey } from "./kinds";

/**
 * Why a customer got each email (design R1, EM6/EM7 footer): one quiet line
 * under the footer of every email a business sends its customers. The send
 * job frames a message with it, and the Emails detail read returns it, so
 * the app's previews say the same words.
 */
const BECAUSE: Record<MessageKey, (business: string) => string> = {
    SIGN_IN_CODE: (b) => `someone asked to sign in to ${b} with this address.`,
    INVOICE_SENT: (b) => `${b} sent you a bill.`,
    INVOICE_REMINDER: (b) => `${b} sent you a bill.`,
    INVOICE_PAYMENT_RECEIVED: (b) => `you paid ${b}.`,
    BOOKING_CONFIRMED: (b) => `you booked with ${b}.`,
    BOOKING_MOVED: (b) => `you booked with ${b}.`,
    BOOKING_CANCELLED: (b) => `you booked with ${b}.`,
    BOOKING_LAPSED: (b) => `you booked with ${b}.`,
    BOOKING_REMINDER: (b) => `you booked with ${b}.`,
    BOOKING_REMINDER_SOON: (b) => `you booked with ${b}.`,
    BOOKING_REQUESTED: (b) => `you asked to book with ${b}.`,
    BOOKING_REQUEST_DECLINED: (b) => `you asked to book with ${b}.`,
    BOOKING_REQUEST_EXPIRED: (b) => `you asked to book with ${b}.`,
    WAITLIST_OFFER: (b) => `you joined a waiting list at ${b}.`,
    BATCH_PLACE_OFFER: (b) => `you joined a waiting list at ${b}.`,
    BATCH_JOIN_APPROVED: (b) => `you asked to join a batch at ${b}.`,
    BATCH_JOIN_DECLINED: (b) => `you asked to join a batch at ${b}.`,
    BATCH_LEFT: (b) => `you were in a batch at ${b}.`,
    CHECK_IN: (b) => `you checked in at ${b}.`,
    WAITLIST_CLASS_CANCELLED: (b) => `you joined a waiting list at ${b}.`,
    COURSE_ENROLLED: (b) => `you joined a course at ${b}.`,
    COURSE_CANCELLED: (b) => `you joined a course at ${b}.`,
    PACK_LOW: (b) => `you have a class pack with ${b}.`,
    PACK_EXPIRING: (b) => `you have a class pack with ${b}.`,
    ORDER_PLACED: (b) => `you ordered from ${b}.`,
    ORDER_READY: (b) => `you ordered from ${b}.`,
    ORDER_HANDED_OVER: (b) => `you ordered from ${b}.`,
    REVIEW_INVITATION: (b) => `you ordered from ${b}.`,
    ORDER_DELIVERED: (b) => `you ordered from ${b}.`,
    ORDER_SENT: (b) => `you ordered from ${b}.`,
    ORDER_TRACKING: (b) => `you ordered from ${b}.`,
    BACK_IN_STOCK_WAITING: (b) =>
        `you asked ${b} to tell you when something is back.`,
    BACK_IN_STOCK: (b) => `you asked ${b} to tell you when something is back.`,
    AUTOPAY_FAILED: (b) => `you pay ${b} by autopay.`,
    AUTOPAY_PRE_DEBIT: (b) => `you pay ${b} by autopay.`,
    AUTOPAY_SET_UP_LINK: (b) => `${b} asked you to turn on autopay.`,
    AUTOPAY_CANCELLED: (b) => `you pay ${b} by autopay.`,
    REFUND_SENT: (b) => `you paid ${b}.`,
    MEMBERSHIP_JOINED: (b) => `you're a member of ${b}.`,
    MEMBERSHIP_PAUSED: (b) => `you're a member of ${b}.`,
    MEMBERSHIP_RESUMED: (b) => `you're a member of ${b}.`,
    MEMBERSHIP_PLAN_CHANGED: (b) => `you're a member of ${b}.`,
    MEMBERSHIP_CANCELLED: (b) => `you're a member of ${b}.`,
    MEMBERSHIP_KEPT: (b) => `you're a member of ${b}.`,
    MEMBERSHIP_ENDING: (b) => `you're a member of ${b}.`,
    THREAD_REPLY: (b) => `you wrote to ${b}.`,
    ENQUIRY_RECEIVED: (b) => `you wrote to ${b}.`,
};

/** "You're getting this because you booked with Prana Yoga Studio." */
export function emailReason(key: string, business: string): string | null {
    const because = (
        BECAUSE as Readonly<Record<string, ((b: string) => string) | undefined>>
    )[key];
    return because ? `You're getting this because ${because(business)}` : null;
}
