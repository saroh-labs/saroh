import type { EmailDocument } from "@saroh/email-blocks";

import { dayWords, moneyWordsMinor } from "../../../common/words-format";
import type { NoticeVars } from "../../site-accounts/notices";
import { renderNotice } from "../../site-accounts/notices";
import type { MembershipNoticeKind } from "../../site-accounts/notices/membership";
import { businessCodeDocument } from "../business-code-email";
import type { RenderedMessage } from "../transactional";
import {
    fillHowToPay,
    fillSecretLink,
    isNoticeTemplate,
    renderAutopayCancelled,
    renderAutopaySetupLink,
    renderReviewInvitation,
} from "../transactional";
import type { MessageKey } from "./kinds";

/**
 * What an email whose words can't be edited yet looks like (ADR-012): today's
 * words from the code that sends it, with sample details (customer Meera,
 * example.com links) and the business's own name, as a document of Saroh's
 * (a trusted body) the app frames in whichever look it is showing. Null for
 * a message with nothing to draw (the invoice family has its own documents).
 */
export interface PreviewSample {
    business: string;
    currency: string;
    timeZone: string;
    now: Date;
}

/** The sign-in code a preview shows. */
export const SAMPLE_CODE = "482913";
const SITE = "https://example.com";

export function lookOnlyPreview(
    key: MessageKey,
    s: PreviewSample,
): EmailDocument | null {
    if (key === "SIGN_IN_CODE") return businessCodeDocument(s.business, 10);
    const rendered = renderedSample(key, s);
    if (!rendered) return null;
    const html = fillHowToPay(
        fillSecretLink(rendered.body, `${SITE}/link`),
        [],
    );
    return {
        subject: [{ text: rendered.subject }],
        blocks: [{ type: "trusted", id: "body", html }],
    };
}

function renderedSample(
    key: MessageKey,
    s: PreviewSample,
): RenderedMessage | null {
    const business = s.business;
    const firstName = "Meera";
    const plan = "Monthly membership";
    const money = (minor: number) => moneyWordsMinor(minor, s.currency);
    switch (key) {
        case "AUTOPAY_SET_UP_LINK":
            return renderAutopaySetupLink({
                business,
                firstName,
                plan,
                method: "UPI",
                limit: money(240000),
                check: null,
                expiresOn: dayWords(days(s.now, 7), s.timeZone),
            });
        case "AUTOPAY_CANCELLED":
            return renderAutopayCancelled({
                business,
                firstName,
                plan,
                invoiceSent: true,
            });
        case "REVIEW_INVITATION":
            return renderReviewInvitation({ store: business, days: 30 });
    }
    if (!isNoticeTemplate(key)) return null;
    return renderNotice(noticeSample(key, s));
}

function noticeSample(
    kind: Extract<MessageKey, NoticeVars["kind"]>,
    s: PreviewSample,
): NoticeVars {
    const business = s.business;
    const firstName = "Meera";
    const timeZone = s.timeZone;
    const plan = "Monthly membership";
    const at = days(s.now, 3);
    const amount = moneyWordsMinor(120000, s.currency);
    const booking = {
        business,
        firstName,
        service: "Consultation",
        staff: null,
        startAt: at,
        fromStartAt: null,
        timeZone,
        byCustomer: false,
        link: `${SITE}/account/bookings`,
    };
    const order = {
        business,
        firstName,
        number: "ORD-1019",
        courier: "Bluedart",
        trackingNumber: "BD123456",
        trackingUrl: `${SITE}/track/BD123456`,
    };
    const waitlist = {
        business,
        firstName,
        service: "Morning class",
        startAt: at,
        heldUntil: days(s.now, 1),
        timeZone,
        link: `${SITE}/claim`,
    };
    const stock = {
        business,
        product: "Linen shirt (Blue / M)",
        link: `${SITE}/shop/linen-shirt`,
        site: SITE,
    };
    const course = {
        business,
        firstName,
        course: "Beginners' course",
        sessions: [at, days(at, 7)],
        timeZone,
        online: false,
        money: null,
    };
    const pack = {
        business,
        firstName,
        pack: "10-class pack",
        unit: "class" as const,
        expiresAt: days(s.now, 7),
        timeZone,
    };
    switch (kind) {
        case "BOOKING_CONFIRMED":
        case "BOOKING_CANCELLED":
        case "BOOKING_LAPSED":
            return { kind, booking };
        case "BOOKING_MOVED":
            return {
                kind,
                booking: { ...booking, fromStartAt: days(s.now, 2) },
            };
        case "WAITLIST_OFFER":
        case "WAITLIST_CLASS_CANCELLED":
            return { kind, waitlist };
        case "ORDER_PLACED":
            return {
                kind,
                placed: {
                    business,
                    firstName,
                    number: order.number,
                    fulfilment: "PICKUP",
                    payOnHandover: false,
                    link: `${SITE}/shop/order`,
                },
            };
        case "ORDER_READY":
            return {
                kind,
                order: {
                    ...order,
                    stage: "READY",
                    pickup: true,
                    courier: null,
                    trackingNumber: null,
                    trackingUrl: null,
                },
            };
        case "ORDER_HANDED_OVER":
            return {
                kind,
                order: { ...order, stage: "HANDED_TO_COURIER", pickup: false },
            };
        case "ORDER_DELIVERED":
        case "ORDER_SENT":
            return {
                kind,
                delivery: {
                    ...order,
                    courier: null,
                    trackingNumber: null,
                    trackingUrl: null,
                },
            };
        case "ORDER_TRACKING":
            return { kind, delivery: order };
        case "BACK_IN_STOCK":
        case "BACK_IN_STOCK_WAITING":
            return { kind, stock };
        case "COURSE_ENROLLED":
            return { kind, course };
        case "COURSE_CANCELLED":
            return {
                kind,
                course: {
                    ...course,
                    money: {
                        state: "PAID",
                        amountMinor: 800000,
                        currency: s.currency,
                    },
                },
            };
        case "PACK_LOW":
            return { kind, pack: { ...pack, left: 1 } };
        case "PACK_EXPIRING":
            return { kind, pack: { ...pack, left: 3 } };
        case "ENQUIRY_RECEIVED":
            return {
                kind,
                enquiry: {
                    business,
                    firstName,
                    message: "Do you open on Sundays?",
                },
            };
        case "THREAD_REPLY":
            return {
                kind,
                reply: {
                    business,
                    firstName,
                    replies: ["Yes, we open at 9 on Sundays."],
                    link: `${SITE}/account/messages`,
                },
            };
        case "REFUND_SENT":
            return {
                kind,
                refund: {
                    business,
                    firstName,
                    amountCents: 50000,
                    currency: s.currency,
                    about: "your order ORD-1019",
                    method: "UPI",
                },
            };
        case "AUTOPAY_FAILED":
            return {
                kind,
                autopay: { business, firstName, plan, amount, payOnline: true },
            };
        case "AUTOPAY_PRE_DEBIT":
            return {
                kind,
                debit: {
                    business,
                    firstName,
                    plan,
                    amount,
                    day: dayWords(days(s.now, 1), timeZone, { weekday: true }),
                },
            };
        case "MEMBERSHIP_ENDING":
            return {
                kind,
                ending: {
                    business,
                    firstName,
                    plan,
                    endsAt: days(s.now, 7),
                    timeZone,
                    link: `${SITE}/account/messages`,
                },
            };
        default:
            return { kind, membership: membership(kind, s) };
    }
}

const VARIANT = {
    MEMBERSHIP_JOINED: "JOINED",
    MEMBERSHIP_PAUSED: "PAUSED",
    MEMBERSHIP_RESUMED: "RESUMED",
    MEMBERSHIP_PLAN_CHANGED: "PLAN_CHANGED",
    MEMBERSHIP_CANCELLED: "CANCELS_AT_END",
    MEMBERSHIP_KEPT: "KEPT",
} as const satisfies Record<MembershipNoticeKind, string>;

function membership(kind: MembershipNoticeKind, s: PreviewSample) {
    return {
        business: s.business,
        firstName: "Meera",
        variant: VARIANT[kind],
        plan: "Monthly membership",
        toPlan: kind === "MEMBERSHIP_PLAN_CHANGED" ? "Unlimited" : null,
        priceMinor: 120000,
        currency: s.currency,
        interval: "MONTH",
        classes: 8,
        on: days(s.now, 30),
        timeZone: s.timeZone,
    };
}

function days(from: Date, n: number): Date {
    return new Date(from.getTime() + n * 86_400_000);
}
