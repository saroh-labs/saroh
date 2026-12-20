import type { EmailBlock, EmailDocument, Run } from "@saroh/email-blocks";

import { dayWords, moneyWordsMinor } from "../../../common/words-format";
import type { NoticeVars } from "../../site-accounts/notices";
import {
    backLink,
    noticeDefinition,
    secretLinkLead,
} from "../../site-accounts/notices";
import { cancelMoneyWords } from "../../site-accounts/notices/cancel-money";
import {
    courseMoneyWords,
    courseSpan,
    sessionsLeftWords,
} from "../../site-accounts/notices/course";
import type { MembershipNoticeKind } from "../../site-accounts/notices/membership";
import {
    classesWords,
    on,
    priceWords,
} from "../../site-accounts/notices/membership";
import { endsOn } from "../../site-accounts/notices/membership-ending";
import {
    noticeWhen,
    safeLink,
    withStop,
} from "../../site-accounts/notices/notice";
import { placedNext } from "../../site-accounts/notices/order";
import { count, packDay } from "../../site-accounts/notices/pack";
import type { NoticeTemplate } from "../transactional";
import { SECRET_LINK_SLOT } from "../transactional";

/**
 * Saroh's words for the customer notices (`site-accounts/notices`) as
 * documents a business can edit (ADR-012, board EDA): a heading, the
 * greeting and the notice's sentence, its facts as a table, then a list
 * (a course's sessions), a quote (what they wrote) or a button, when it
 * has one. The subject and sentence are today's words with detail chips.
 * Only a part a notice picks by case (who moved a booking, what happens
 * to the money, how long a pause lasts) is one small detail, so an edited
 * email still says the right thing in every case. `notice-defaults.spec`
 * checks the subject and sentence word for word against `renderNotice`.
 */

const t = (text: string): Run => ({ text });
const d = (detail: string): Run => ({ detail });

/** What each detail is called in the editor. */
const LABELS: Record<string, string> = {
    firstName: "First name",
    business: "Business name",
    service: "Service",
    when: "When",
    staff: "Team member",
    withStaff: "With whom, when named",
    moveSubject: "Moved, or who it's with now",
    moveSentence: "What moved",
    cancelSubject: "Subject line",
    cancelSentence: "What was cancelled",
    money: "What happens to the money",
    heldUntil: "Held until",
    reason: "Their reason, when given",
    course: "Course",
    span: "The sessions, in short",
    online: "Online, when it is",
    sessionsLeft: "Sessions still to come",
    pack: "Pack",
    credits: "Credits left",
    useBy: "Use by",
    units: "Classes or sessions",
    expireVerb: "Expires or expire",
    itOrThem: "It or them",
    number: "Order number",
    payment: "How it's paid",
    next: "What happens next",
    readyFor: "For pick-up, when it is",
    readyHow: "Ready how",
    whereItIs: "Where it is",
    tracking: "Tracking number, when there is one",
    withCourier: "Courier, when named",
    product: "Product",
    plan: "Plan",
    atPrice: "Price, when there is one",
    startLine: "When it starts or renews",
    classesLine: "Classes it includes",
    pauseRest: "Until when, and what's on hold",
    renewsOn: "Renews on",
    renewsLine: "When it renews, if it does",
    cancelRest: "When it ends",
    planChange: "How the plan changes",
    planSentence: "What changes in the plan",
    endsOn: "Ends on",
    amount: "Amount",
    day: "Debit day",
    about: "What it's for",
    how: "How you paid",
    linkLine: "Words above the link",
    link: "Link",
    listLead: "Words above the list",
    list: "The list",
    quoteLead: "Words above the message",
    quote: "The message",
};

/** One notice's email, as words and chips. */
interface NoticeWords {
    heading: Run[];
    subject: Run[];
    preview?: Run[];
    sentence: Run[];
    facts?: { label: string; detail: string }[];
    /** Its one link, as a button, with any words above it. */
    button?: { label: string; line?: Run[]; secret?: true };
    /** It never knows the customer's name: "Hello," as today. */
    noName?: true;
    list?: true;
    quote?: true;
}

const BOOKING_FACTS = [
    { label: "Service", detail: "service" },
    { label: "When", detail: "when" },
    { label: "With", detail: "staff" },
];
const BOOKING_BUTTON = { label: "See, move or cancel your booking" };
const ORDER_FACTS = [{ label: "Order", detail: "number" }];
const ORDER_SUBJECT = [
    t("Your order "),
    d("number"),
    t(" from "),
    d("business"),
];
const MEMBERSHIP_AT = [t("Your membership at "), d("business")];
const PLAN_FACTS = [{ label: "Plan", detail: "plan" }];
const PACK_FACTS = [
    { label: "Pack", detail: "pack" },
    { label: "Left", detail: "credits" },
    { label: "Use by", detail: "useBy" },
];

export const NOTICE_WORDS: Record<NoticeTemplate, NoticeWords> = {
    BOOKING_CONFIRMED: {
        heading: [t("You're booked")],
        subject: [t("You're booked with "), d("business")],
        preview: [d("service"), t(" on "), d("when"), t(".")],
        sentence: [
            t("Your "),
            d("service"),
            d("withStaff"),
            t(" on "),
            d("when"),
            t(" is booked."),
        ],
        facts: BOOKING_FACTS,
        button: BOOKING_BUTTON,
    },
    BOOKING_MOVED: {
        heading: [t("Your booking moved")],
        subject: [
            t("Your booking with "),
            d("business"),
            t(" "),
            d("moveSubject"),
        ],
        preview: [d("service"), t(" is now on "), d("when"), t(".")],
        sentence: [d("moveSentence")],
        facts: BOOKING_FACTS,
        button: BOOKING_BUTTON,
    },
    BOOKING_CANCELLED: {
        heading: [t("Your booking is cancelled")],
        subject: [d("cancelSubject")],
        sentence: [d("cancelSentence"), d("money")],
        facts: BOOKING_FACTS,
    },
    BOOKING_LAPSED: {
        heading: [t("Your hold has lapsed")],
        subject: [t("Your hold with "), d("business"), t(" has lapsed")],
        sentence: [
            t("Your hold on "),
            d("service"),
            t(", "),
            d("when"),
            t(" has lapsed because it wasn't paid."),
        ],
        facts: BOOKING_FACTS,
        button: { label: "Book again" },
    },
    WAITLIST_OFFER: {
        heading: [t("A place opened up")],
        subject: [t("A place opened at "), d("business")],
        preview: [t("It's held for you until "), d("heldUntil"), t(".")],
        sentence: [
            t("A place opened in "),
            d("service"),
            t(" on "),
            d("when"),
            t(". It's held for you until "),
            d("heldUntil"),
            t("."),
        ],
        facts: [
            { label: "Class", detail: "service" },
            { label: "When", detail: "when" },
            { label: "Held until", detail: "heldUntil" },
        ],
        button: { label: "Book your place before then" },
    },
    WAITLIST_CLASS_CANCELLED: {
        heading: [t("Your class is cancelled")],
        subject: [d("business"), t(" cancelled "), d("service")],
        sentence: [
            d("business"),
            t(" cancelled "),
            d("service"),
            t(" on "),
            d("when"),
            t(", the class you were waiting for."),
            d("reason"),
            t(" You're no longer on its waitlist."),
        ],
        facts: [
            { label: "Class", detail: "service" },
            { label: "When", detail: "when" },
        ],
    },
    COURSE_ENROLLED: {
        heading: [t("You're enrolled")],
        subject: [
            t("You're enrolled in "),
            d("course"),
            t(" at "),
            d("business"),
        ],
        sentence: [
            t("You're enrolled in "),
            d("course"),
            t(": "),
            d("span"),
            t("."),
            d("online"),
        ],
        list: true,
    },
    COURSE_CANCELLED: {
        heading: [t("Your place is cancelled")],
        subject: [
            t("Your place in "),
            d("course"),
            t(" at "),
            d("business"),
            t(" is cancelled"),
        ],
        sentence: [
            t("Your place in "),
            d("course"),
            t(" is cancelled."),
            d("sessionsLeft"),
            d("money"),
        ],
        facts: [{ label: "Course", detail: "course" }],
    },
    PACK_LOW: {
        heading: [t("One credit left")],
        subject: [t("You have "), d("credits"), t(" left at "), d("business")],
        sentence: [
            t("You have "),
            d("credits"),
            t(" left in your "),
            d("pack"),
            t(". Use it by "),
            d("useBy"),
            t("."),
        ],
        facts: PACK_FACTS,
    },
    PACK_EXPIRING: {
        heading: [t("Your credits expire soon")],
        subject: [
            t("Your "),
            d("units"),
            t(" at "),
            d("business"),
            t(" expire on "),
            d("useBy"),
        ],
        sentence: [
            t("Your "),
            d("credits"),
            t(" in your "),
            d("pack"),
            t(" "),
            d("expireVerb"),
            t(" on "),
            d("useBy"),
            t(". Book before then to use "),
            d("itOrThem"),
            t("."),
        ],
        facts: PACK_FACTS,
    },
    ORDER_PLACED: {
        heading: [t("We have your order")],
        subject: ORDER_SUBJECT,
        preview: [t("Order "), d("number"), d("payment")],
        sentence: [
            t("We have your order "),
            d("number"),
            d("payment"),
            d("next"),
        ],
        facts: ORDER_FACTS,
        button: { label: "See your order" },
    },
    ORDER_READY: {
        heading: [t("Your order is ready")],
        subject: [...ORDER_SUBJECT, t(" is ready"), d("readyFor")],
        sentence: [
            t("Your order "),
            d("number"),
            t(" is "),
            d("readyHow"),
            t("."),
        ],
        facts: ORDER_FACTS,
    },
    ORDER_HANDED_OVER: {
        heading: [t("Your order is on its way")],
        subject: [...ORDER_SUBJECT, t(" is on its way")],
        sentence: [
            t("Your order "),
            d("number"),
            t(" is "),
            d("whereItIs"),
            t("."),
            d("tracking"),
        ],
        facts: ORDER_FACTS,
        button: { label: "Track it" },
    },
    ORDER_DELIVERED: {
        heading: [t("Your order was delivered")],
        subject: [...ORDER_SUBJECT, t(" has been delivered")],
        sentence: [t("Your order "), d("number"), t(" has been delivered.")],
        facts: ORDER_FACTS,
    },
    ORDER_SENT: {
        heading: [t("Your order has been sent")],
        subject: [...ORDER_SUBJECT, t(" has been sent")],
        sentence: [
            t("Your order "),
            d("number"),
            t(
                " has been sent. If you can't find the download or access details, ",
            ),
            d("business"),
            t(" can help."),
        ],
        facts: ORDER_FACTS,
    },
    ORDER_TRACKING: {
        heading: [t("Track your order")],
        subject: [
            t("Track your order "),
            d("number"),
            t(" from "),
            d("business"),
        ],
        sentence: [
            t("You can track your order "),
            d("number"),
            d("withCourier"),
            t(" now."),
            d("tracking"),
        ],
        facts: ORDER_FACTS,
        button: { label: "Track your parcel" },
    },
    MEMBERSHIP_JOINED: {
        heading: [t("Welcome")],
        subject: [t("Welcome to "), d("plan"), t(" at "), d("business")],
        sentence: [
            t("You've joined "),
            d("plan"),
            d("atPrice"),
            t(". "),
            d("startLine"),
            d("classesLine"),
        ],
        facts: PLAN_FACTS,
    },
    MEMBERSHIP_PAUSED: {
        heading: [t("Your membership is paused")],
        subject: [...MEMBERSHIP_AT, t(" is paused")],
        sentence: [
            t("Your "),
            d("plan"),
            t(" membership is paused"),
            d("pauseRest"),
        ],
        facts: PLAN_FACTS,
    },
    MEMBERSHIP_RESUMED: {
        heading: [t("Your membership started again")],
        subject: [...MEMBERSHIP_AT, t(" has started again")],
        sentence: [
            t("Your "),
            d("plan"),
            t(
                " membership has started again, and your classes are back. It renews next on ",
            ),
            d("renewsOn"),
            t("."),
        ],
        facts: [...PLAN_FACTS, { label: "Renews on", detail: "renewsOn" }],
    },
    MEMBERSHIP_PLAN_CHANGED: {
        heading: [t("Your membership plan")],
        subject: [...MEMBERSHIP_AT, t(" "), d("planChange")],
        sentence: [d("planSentence")],
    },
    MEMBERSHIP_CANCELLED: {
        heading: [t("Your membership is cancelled")],
        subject: [...MEMBERSHIP_AT, t(" is cancelled")],
        sentence: [
            t("Your "),
            d("plan"),
            t(" membership is cancelled"),
            d("cancelRest"),
        ],
        facts: PLAN_FACTS,
    },
    MEMBERSHIP_KEPT: {
        heading: [t("Your membership carries on")],
        subject: [...MEMBERSHIP_AT, t(" carries on")],
        sentence: [
            t("Your "),
            d("plan"),
            t(" membership carries on: it's no longer set to end."),
            d("renewsLine"),
        ],
        facts: PLAN_FACTS,
    },
    MEMBERSHIP_ENDING: {
        heading: [t("Your membership ends soon")],
        subject: [...MEMBERSHIP_AT, t(" ends on "), d("endsOn")],
        sentence: [
            t("Your "),
            d("plan"),
            t(" membership ends on "),
            d("endsOn"),
            t(
                ". Nothing more will be charged. To keep it, let us know before then.",
            ),
        ],
        facts: [...PLAN_FACTS, { label: "Ends on", detail: "endsOn" }],
        button: { label: "To keep it, send us a message" },
    },
    AUTOPAY_FAILED: {
        heading: [t("Autopay didn't go through")],
        subject: [t("We couldn't take your payment for "), d("plan")],
        sentence: [
            t("We couldn't take "),
            d("amount"),
            t(" for "),
            d("plan"),
            t(" by autopay."),
        ],
        facts: [
            { label: "Plan", detail: "plan" },
            { label: "Amount", detail: "amount" },
        ],
        // Pay online or see how to pay: picked by the invoice.
        button: { label: "Open invoice", line: [d("linkLine")], secret: true },
    },
    AUTOPAY_PRE_DEBIT: {
        heading: [t("A payment is coming up")],
        subject: [
            d("amount"),
            t(" will be taken from your bank account on "),
            d("day"),
        ],
        sentence: [
            d("amount"),
            t(" will be taken from your bank account on "),
            d("day"),
            t(" for "),
            d("plan"),
            t(
                ": your membership's renewal, by the autopay you set up. If anything about it looks wrong, ask ",
            ),
            d("business"),
            t(" before then."),
        ],
        facts: [
            { label: "Plan", detail: "plan" },
            { label: "Amount", detail: "amount" },
            { label: "On", detail: "day" },
        ],
    },
    REFUND_SENT: {
        heading: [t("Your refund is on its way")],
        subject: [t("Your refund from "), d("business")],
        sentence: [
            d("amount"),
            d("about"),
            t(" is on its way back to how you paid"),
            d("how"),
            t(". It usually takes 5–7 working days."),
        ],
        facts: [{ label: "Amount", detail: "amount" }],
    },
    THREAD_REPLY: {
        heading: [t("You have a reply")],
        subject: [d("business"), t(" replied to your message")],
        sentence: [d("business"), t(" replied to your message.")],
        quote: true,
        button: { label: "Read it and reply in your Messages" },
    },
    ENQUIRY_RECEIVED: {
        heading: [t("We got your message")],
        subject: [d("business"), t(" got your message")],
        sentence: [
            t("Thanks for getting in touch. "),
            d("business"),
            t(" got your message and will reply soon."),
        ],
        quote: true,
    },
    BACK_IN_STOCK: {
        heading: [t("It's back")],
        subject: [d("product"), t(" is back at "), d("business")],
        sentence: [
            d("product"),
            t(" is back at "),
            d("business"),
            t(
                ". You asked us to tell you, and this is the last email you'll get about it.",
            ),
        ],
        facts: [{ label: "Product", detail: "product" }],
        button: { label: "See it" },
        noName: true,
    },
    BACK_IN_STOCK_WAITING: {
        heading: [t("You're on the list")],
        subject: [t("We'll email you when "), d("product"), t(" is back")],
        sentence: [
            t("You asked "),
            d("business"),
            t(" to tell you when "),
            d("product"),
            t(" is back. We'll email you once when it is, and that's all."),
        ],
        facts: [{ label: "Product", detail: "product" }],
        button: {
            label: "Stop waiting",
            line: [t("Changed your mind?")],
            secret: true,
        },
        noName: true,
    },
};

/** Saroh's document for a notice, as board EDA draws it. */
export function noticeDocument(kind: NoticeTemplate): EmailDocument {
    const w = NOTICE_WORDS[kind];
    const blocks: EmailBlock[] = [
        { type: "heading", id: "heading", runs: w.heading },
        {
            type: "text",
            id: "intro",
            paragraphs: [
                w.noName ? [t("Hello,")] : [t("Hi "), d("firstName"), t(",")],
                w.sentence,
            ],
        },
    ];
    if (w.facts) {
        blocks.push({ type: "facts", id: "facts", rows: w.facts });
    }
    if (w.list) {
        blocks.push({
            type: "text",
            id: "list",
            paragraphs: [[d("listLead")], [d("list")]],
        });
    }
    if (w.quote) {
        blocks.push(
            { type: "text", id: "quote-lead", paragraphs: [[d("quoteLead")]] },
            { type: "note", id: "quote", paragraphs: [[d("quote")]] },
        );
    }
    if (w.button) {
        if (w.button.line) {
            blocks.push({
                type: "text",
                id: "link-line",
                paragraphs: [w.button.line],
            });
        }
        blocks.push({
            type: "button",
            id: "link",
            ...(w.button.secret ? { locked: true } : {}),
            label: w.button.label,
            href: { detail: "link" },
        });
    }
    return {
        subject: w.subject,
        ...(w.preview ? { preview: w.preview } : {}),
        blocks,
    };
}

/** A notice's detail keys, with their labels, in the order its email uses them. */
export function noticeDetailLabels(
    kind: NoticeTemplate,
): { key: string; label: string }[] {
    const keys = [
        ...new Set(
            [
                ...JSON.stringify(noticeDocument(kind)).matchAll(
                    /"detail":"(\w+)"/g,
                ),
            ].map((m) => m[1]),
        ),
    ];
    return keys.map((key) => ({ key, label: LABELS[key] ?? key }));
}

/**
 * A notice's details at send time, worded as `renderNotice` words them.
 * Its one link: the secret one as the send job's slot, else its own link
 * (a tracking page), else the way back.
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
        ...caseWords(vars),
        listLead: listed ? list.lead : "",
        list: listed ? list.items.join("\n") : "",
        quoteLead: quote?.lead ?? "",
        quote: quote?.text ?? "",
        linkLine: link?.lead ?? "",
        link: link?.url ?? "",
    };
}

/** " with ‹x›", or nothing. */
const withWord = (x: string | null | undefined) => (x ? ` with ${x}` : "");
/** " ‹words›", or nothing. */
const spaced = (x: string | null | undefined) => (x ? ` ${x}` : "");

/** A notice's facts and the parts of its words it picks by case. */
function caseWords(vars: NoticeVars): Record<string, string> {
    const def = noticeDefinition(vars.kind);
    switch (vars.kind) {
        case "BOOKING_CONFIRMED":
        case "BOOKING_MOVED":
        case "BOOKING_CANCELLED":
        case "BOOKING_LAPSED": {
            const b = vars.booking;
            const facts = {
                service: b.service,
                when: noticeWhen(b.startAt, b.timeZone),
                staff: b.staff ?? "",
                withStaff: withWord(b.staff),
            };
            if (vars.kind === "BOOKING_MOVED") {
                return {
                    ...facts,
                    moveSubject:
                        b.reassigned && b.staff
                            ? `is now with ${b.staff}`
                            : "has moved",
                    moveSentence: def.sentence(vars),
                };
            }
            if (vars.kind === "BOOKING_CANCELLED") {
                return {
                    ...facts,
                    cancelSubject: def.subject(vars),
                    // The sentence without its money line, then the line.
                    cancelSentence: def.sentence({
                        ...vars,
                        booking: { ...b, money: null },
                    }),
                    money: spaced(
                        cancelMoneyWords(b.money, b.business, {
                            classCancelled: b.classCancelled === true,
                        }),
                    ),
                };
            }
            return facts;
        }
        case "WAITLIST_OFFER": {
            const w = vars.waitlist;
            return {
                service: w.service,
                when: noticeWhen(w.startAt, w.timeZone),
                heldUntil: noticeWhen(w.heldUntil, w.timeZone),
            };
        }
        case "WAITLIST_CLASS_CANCELLED": {
            const w = vars.waitlist;
            return {
                service: w.service,
                when: noticeWhen(w.startAt, w.timeZone),
                reason: w.reason ? ` Their reason: ${withStop(w.reason)}` : "",
            };
        }
        case "ORDER_PLACED": {
            const p = vars.placed;
            const pickup = p.fulfilment === "PICKUP";
            const delivered =
                p.fulfilment === "LOCAL_DELIVERY" ||
                p.fulfilment === "SHIPPING";
            return {
                number: p.number,
                payment: p.payOnHandover
                    ? pickup
                        ? ". You pay at pick-up."
                        : delivered
                          ? ". You pay when it's delivered."
                          : ". You pay when you get it."
                    : ", and it's paid.",
                next: placedNext(p),
            };
        }
        case "ORDER_READY":
        case "ORDER_HANDED_OVER": {
            const o = vars.order;
            const out = o.stage === "OUT_FOR_DELIVERY";
            return {
                number: o.number,
                readyFor: o.pickup ? " for pick-up" : "",
                readyHow: o.pickup
                    ? "ready for pick-up"
                    : "packed and ready to go",
                whereItIs: out
                    ? "out for delivery"
                    : `on its way${withWord(o.courier)}`,
                tracking:
                    !out && o.trackingNumber
                        ? ` Tracking number: ${o.trackingNumber}.`
                        : "",
            };
        }
        case "ORDER_DELIVERED":
        case "ORDER_SENT":
        case "ORDER_TRACKING": {
            const o = vars.delivery;
            return {
                number: o.number,
                withCourier: withWord(o.courier),
                tracking: o.trackingNumber
                    ? ` Tracking number: ${o.trackingNumber}.`
                    : "",
            };
        }
        case "COURSE_ENROLLED":
        case "COURSE_CANCELLED": {
            const c = vars.course;
            return {
                course: c.course,
                span: courseSpan(c),
                online: c.online ? " Every session is online." : "",
                sessionsLeft: sessionsLeftWords(c),
                money: spaced(courseMoneyWords(c.money, c.business)),
            };
        }
        case "PACK_LOW":
        case "PACK_EXPIRING": {
            const p = vars.pack;
            return {
                pack: p.pack,
                credits: count(p.left, p.unit),
                useBy: packDay(p),
                units: p.unit === "class" ? "classes" : "sessions",
                expireVerb: p.left === 1 ? "expires" : "expire",
                itOrThem: p.left === 1 ? "it" : "them",
            };
        }
        case "BACK_IN_STOCK":
        case "BACK_IN_STOCK_WAITING":
            return { product: vars.stock.product };
        case "MEMBERSHIP_ENDING":
            return { plan: vars.ending.plan, endsOn: endsOn(vars.ending) };
        case "AUTOPAY_FAILED":
            return { plan: vars.autopay.plan, amount: vars.autopay.amount };
        case "AUTOPAY_PRE_DEBIT":
            return {
                plan: vars.debit.plan,
                amount: vars.debit.amount,
                day: vars.debit.day,
            };
        case "REFUND_SENT": {
            const r = vars.refund;
            return {
                amount: moneyWordsMinor(r.amountCents, r.currency),
                about: r.about ? ` for ${r.about}` : "",
                how: r.method ? ` (${r.method})` : "",
            };
        }
        case "ENQUIRY_RECEIVED":
        case "THREAD_REPLY":
            return {};
        default:
            return membershipWords(vars.membership, def.sentence(vars));
    }
}

/** A membership's facts, and the parts its variant picks. */
function membershipWords(
    m: Extract<NoticeVars, { membership: unknown }>["membership"],
    sentence: string,
): Record<string, string> {
    const price = priceWords(m);
    const renews = `It renews next on ${on(m)}.`;
    return {
        plan: m.plan,
        atPrice: price ? `, at ${price}` : "",
        startLine:
            m.variant === "STARTS_LATER"
                ? `It starts on ${on(m)}, and nothing is charged before then.`
                : renews,
        classesLine: classesWords(m),
        pauseRest:
            m.variant === "PAUSED"
                ? ` until ${on(m)}. No charges until ${on(m)}; your classes are on hold. It starts again on its own.`
                : ". No charges while it's paused; your classes are on hold until it starts again.",
        renewsOn: on(m),
        renewsLine: m.on ? ` ${renews}` : "",
        cancelRest:
            m.variant === "CANCELLED_NOW"
                ? " and has ended today. Nothing more will be charged."
                : `. You keep your classes until ${on(m)}, and nothing more will be charged.`,
        planChange:
            m.variant === "PLAN_CHANGE_BOOKED"
                ? "is changing plan"
                : m.variant === "PLAN_CHANGE_CALLED_OFF"
                  ? `stays on ${m.plan}`
                  : "has changed plan",
        planSentence: sentence,
    };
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
