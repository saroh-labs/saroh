import type { EmailBlock, EmailDocument, Run } from "@saroh/email-blocks";

import { dayWords, moneyWordsMinor } from "../../../common/words-format";
import type { NoticeVars } from "../../site-accounts/notices";
import {
    backLink,
    noticeDefinition,
    secretLinkLead,
} from "../../site-accounts/notices";
import type { MembershipNoticeKind } from "../../site-accounts/notices/membership";
import { noticeWhen, safeLink } from "../../site-accounts/notices/notice";
import type { NoticeTemplate } from "../transactional";
import { SECRET_LINK_SLOT } from "../transactional";

/**
 * Saroh's words for the customer notices (`site-accounts/notices`) as
 * documents a business can edit (ADR-012). Every notice is the same shape
 * `renderNotice` draws: a greeting, the notice's sentence, then a list
 * (a course's sessions), a quote (what they wrote) or a link, when it has
 * one. The subject and the sentence are picked by case in each notice's
 * own file (who moved a booking, a refund's money, a class's reason), so
 * each is ONE detail here, and an edited email still says the right thing
 * in every case. A notice's main facts (service, when, plan…) are details
 * too, for a business that writes its own sentence.
 */

/** How each notice's email is drawn beyond its sentence. */
interface NoticeShape {
    /** Its one link, as a button with these words. */
    button?: string;
    /** The link is a secret one (a fresh pay link, a stop link): locked. */
    secret?: true;
    /** It never knows the customer's name: "Hello," as today. */
    noName?: true;
    list?: true;
    quote?: true;
    /** Its facts, as details (keys of {@link EXTRA_LABELS}). */
    extras: readonly ExtraKey[];
}

const EXTRA_LABELS = {
    service: "Service",
    when: "When",
    staff: "Team member",
    course: "Course",
    pack: "Pack",
    left: "Credits left",
    number: "Order number",
    product: "Product",
    plan: "Plan",
    endsOn: "Ends on",
    amount: "Amount",
    day: "Debit day",
} as const;
type ExtraKey = keyof typeof EXTRA_LABELS;

const BOOKING: ExtraKey[] = ["service", "when", "staff"];

export const NOTICE_SHAPES: Record<NoticeTemplate, NoticeShape> = {
    BOOKING_CONFIRMED: { button: "See your booking", extras: BOOKING },
    BOOKING_MOVED: { button: "See your booking", extras: BOOKING },
    BOOKING_CANCELLED: { extras: BOOKING },
    BOOKING_LAPSED: { button: "Book again", extras: BOOKING },
    ORDER_PLACED: { button: "See your order", extras: ["number"] },
    ORDER_READY: { extras: ["number"] },
    ORDER_HANDED_OVER: { button: "Track it", extras: ["number"] },
    WAITLIST_OFFER: { button: "Book your place", extras: ["service", "when"] },
    ENQUIRY_RECEIVED: { quote: true, extras: [] },
    ORDER_DELIVERED: { extras: ["number"] },
    ORDER_SENT: { extras: ["number"] },
    ORDER_TRACKING: { button: "Track your parcel", extras: ["number"] },
    MEMBERSHIP_JOINED: { extras: ["plan"] },
    MEMBERSHIP_PAUSED: { extras: ["plan"] },
    MEMBERSHIP_RESUMED: { extras: ["plan"] },
    MEMBERSHIP_PLAN_CHANGED: { extras: ["plan"] },
    MEMBERSHIP_CANCELLED: { extras: ["plan"] },
    MEMBERSHIP_KEPT: { extras: ["plan"] },
    MEMBERSHIP_ENDING: {
        button: "Send us a message",
        extras: ["plan", "endsOn"],
    },
    THREAD_REPLY: { button: "Read and reply", quote: true, extras: [] },
    AUTOPAY_FAILED: {
        button: "Open invoice",
        secret: true,
        extras: ["plan", "amount"],
    },
    AUTOPAY_PRE_DEBIT: { extras: ["plan", "amount", "day"] },
    REFUND_SENT: { extras: ["amount"] },
    COURSE_ENROLLED: { list: true, extras: ["course"] },
    COURSE_CANCELLED: { extras: ["course"] },
    WAITLIST_CLASS_CANCELLED: { extras: ["service", "when"] },
    BACK_IN_STOCK: { button: "See it", noName: true, extras: ["product"] },
    BACK_IN_STOCK_WAITING: {
        button: "Stop waiting",
        secret: true,
        noName: true,
        extras: ["product"],
    },
    PACK_LOW: { extras: ["pack", "left"] },
    PACK_EXPIRING: { extras: ["pack", "left"] },
};

/** A notice's detail keys, with their labels, in the editor's order. */
export function noticeDetailLabels(
    kind: NoticeTemplate,
): { key: string; label: string }[] {
    const shape = NOTICE_SHAPES[kind];
    return [
        ...(shape.noName ? [] : [{ key: "firstName", label: "First name" }]),
        { key: "business", label: "Business name" },
        { key: "subject", label: "Subject line" },
        { key: "sentence", label: "What happened" },
        ...shape.extras.map((key) => ({ key, label: EXTRA_LABELS[key] })),
        ...(shape.list
            ? [
                  { key: "listLead", label: "Words above the list" },
                  { key: "list", label: "The list" },
              ]
            : []),
        ...(shape.quote
            ? [
                  { key: "quoteLead", label: "Words above the message" },
                  { key: "quote", label: "The message" },
              ]
            : []),
        ...(shape.button
            ? [
                  { key: "linkLine", label: "Words above the link" },
                  { key: "link", label: "Link" },
              ]
            : []),
    ];
}

const t = (text: string): Run => ({ text });
const d = (detail: string): Run => ({ detail });

/** Saroh's document for a notice: today's `renderNotice`, as blocks. */
export function noticeDocument(kind: NoticeTemplate): EmailDocument {
    const shape = NOTICE_SHAPES[kind];
    const blocks: EmailBlock[] = [
        {
            type: "text",
            id: "intro",
            paragraphs: [
                shape.noName
                    ? [t("Hello,")]
                    : [t("Hi "), d("firstName"), t(",")],
                [d("sentence")],
            ],
        },
    ];
    if (shape.list) {
        blocks.push({
            type: "text",
            id: "list",
            paragraphs: [[d("listLead")], [d("list")]],
        });
    }
    if (shape.quote) {
        blocks.push(
            { type: "text", id: "quote-lead", paragraphs: [[d("quoteLead")]] },
            { type: "note", id: "quote", paragraphs: [[d("quote")]] },
        );
    }
    if (shape.button) {
        blocks.push(
            { type: "text", id: "link-line", paragraphs: [[d("linkLine")]] },
            {
                type: "button",
                id: "link",
                ...(shape.secret ? { locked: true } : {}),
                label: shape.button,
                href: { detail: "link" },
            },
        );
    }
    return { subject: [d("subject")], blocks };
}

/**
 * A notice's details at send time, worded by the notice's own file as
 * `renderNotice` words them. Its one link: the secret one as the send
 * job's slot, else its own link (a tracking page), else the way back.
 */
export function noticeDetails(vars: NoticeVars): Record<string, string> {
    const def = noticeDefinition(vars.kind);
    const { business, firstName } = def.names(vars);
    const secretLead = secretLinkLead(vars);
    const own = (def.links?.(vars) ?? []).flatMap((line) => {
        const url = safeLink(line.url);
        return url ? [{ lead: line.lead, url }] : [];
    });
    const link =
        secretLead !== null
            ? { lead: secretLead, url: SECRET_LINK_SLOT }
            : own.length > 0
              ? own[0]
              : backLink(vars);
    const list = def.list?.(vars) ?? null;
    const quote = def.quote?.(vars) ?? null;
    const listed = list && list.items.length > 0;
    return {
        // shortcut: "Hi there," where today's says "Hello," for a nameless
        // customer, as the invoice defaults do.
        firstName: firstName ?? "there",
        business,
        subject: def.subject(vars),
        sentence: def.sentence(vars),
        ...noticeExtras(vars),
        listLead: listed ? list.lead : "",
        list: listed ? list.items.join("\n") : "",
        quoteLead: quote?.lead ?? "",
        quote: quote?.text ?? "",
        linkLine: link?.lead ?? "",
        link: link?.url ?? "",
    };
}

/** A notice's facts, for a business that writes its own sentence. */
function noticeExtras(vars: NoticeVars): Partial<Record<ExtraKey, string>> {
    switch (vars.kind) {
        case "BOOKING_CONFIRMED":
        case "BOOKING_MOVED":
        case "BOOKING_CANCELLED":
        case "BOOKING_LAPSED": {
            const b = vars.booking;
            return {
                service: b.service,
                when: noticeWhen(b.startAt, b.timeZone),
                staff: b.staff ?? "",
            };
        }
        case "WAITLIST_OFFER":
        case "WAITLIST_CLASS_CANCELLED":
            return {
                service: vars.waitlist.service,
                when: noticeWhen(vars.waitlist.startAt, vars.waitlist.timeZone),
            };
        case "ORDER_PLACED":
            return { number: vars.placed.number };
        case "ORDER_READY":
        case "ORDER_HANDED_OVER":
            return { number: vars.order.number };
        case "ORDER_DELIVERED":
        case "ORDER_SENT":
        case "ORDER_TRACKING":
            return { number: vars.delivery.number };
        case "COURSE_ENROLLED":
        case "COURSE_CANCELLED":
            return { course: vars.course.course };
        case "PACK_LOW":
        case "PACK_EXPIRING":
            return { pack: vars.pack.pack, left: String(vars.pack.left) };
        case "BACK_IN_STOCK":
        case "BACK_IN_STOCK_WAITING":
            return { product: vars.stock.product };
        case "MEMBERSHIP_ENDING":
            return {
                plan: vars.ending.plan,
                endsOn: dayWords(vars.ending.endsAt, vars.ending.timeZone),
            };
        case "AUTOPAY_FAILED":
            return { plan: vars.autopay.plan, amount: vars.autopay.amount };
        case "AUTOPAY_PRE_DEBIT":
            return {
                plan: vars.debit.plan,
                amount: vars.debit.amount,
                day: vars.debit.day,
            };
        case "REFUND_SENT":
            return {
                amount: moneyWordsMinor(
                    vars.refund.amountCents,
                    vars.refund.currency,
                ),
            };
        case "ENQUIRY_RECEIVED":
        case "THREAD_REPLY":
            return {};
        default:
            return { plan: vars.membership.plan };
    }
}

/** What a preview's sample notice is about. */
export interface Sample {
    business: string;
    currency: string;
    timeZone: string;
    now: Date;
}

const SITE = "https://example.com";
/** A fixed day and zone (a sample, so UTC), so a preview reads the same each time. */
const SAMPLE_NOW = new Date("2027-01-04T10:00:00.000Z");

/**
 * A notice's details for previews and test sends: sample customer Meera,
 * example.com links, and the business's own name in its sentence.
 */
export function noticeSampleDetails(
    kind: NoticeTemplate,
    currency: string,
    business: string,
): Record<string, string> {
    const sample = noticeDetails(
        noticeSample(kind, {
            business,
            currency,
            timeZone: "UTC",
            now: SAMPLE_NOW,
        }),
    );
    return sample.link === SECRET_LINK_SLOT
        ? { ...sample, link: `${SITE}/link` }
        : sample;
}

export function noticeSample(kind: NoticeTemplate, s: Sample): NoticeVars {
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

function membership(kind: MembershipNoticeKind, s: Sample) {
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
