import type { EmailBlock, EmailDocument, Run } from "@saroh/email-blocks";

import {
    dayWords,
    moneyWordsMinor,
    timeWords,
} from "../../../common/words-format";
import type { NoticeVars } from "../../site-accounts/notices";
import {
    backLink,
    noticeDefinition,
    secretLinkLead,
} from "../../site-accounts/notices";
import { keptUntilWords } from "../../site-accounts/notices/batch-join";
import type { BookingReminderVars } from "../../site-accounts/notices/booking-reminder";
import {
    mapLink,
    reminderWhen,
    reminderWhenInline,
    ruleLine,
    spanWords,
} from "../../site-accounts/notices/booking-reminder";
import { cancelMoneyWords } from "../../site-accounts/notices/cancel-money";
import { endedWords } from "../../site-accounts/notices/check-in";
import {
    courseMoneyWords,
    courseSpan,
    sessionsLeftWords,
} from "../../site-accounts/notices/course";
import type { MembershipNoticeKind } from "../../site-accounts/notices/membership";
import {
    cancelRest,
    classesWords,
    nextLine,
    on,
    pauseRest,
    priceWords,
} from "../../site-accounts/notices/membership";
import {
    endingRest,
    endsOn,
} from "../../site-accounts/notices/membership-ending";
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
    keptUntil: "The last day still booked",
    batch: "Batch",
    checkedInAt: "Checked in at",
    endedLine: "What to do about an ended membership, when it has",
    reason: "Their reason, when given",
    course: "Course",
    span: "The sessions, in short",
    online: "Online, when it is",
    sessionsLeft: "Sessions still to come",
    pack: "Pack",
    credits: "Credits left",
    useBy: "Use by",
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
    endingRest: "What is charged, and how to keep it",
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
    whenShort: "Day and time, in short",
    whenInline: "Day and time, inside a sentence",
    time: "Time",
    lead: "The reminder, with your rule and your line",
    mapLink: "Map link",
    freeUpLink: "Free up my place link",
    rule: "The free-cancel rule",
    ownLine: "Your own line",
    address: "Address",
    moveLink: "Move link",
    cancelLink: "Cancel link",
};

/** One notice's email, as words and chips. */
interface NoticeWords {
    heading: Run[];
    subject: Run[];
    preview?: Run[];
    sentence: Run[];
    /**
     * Its facts, offered as chips in the editor. Not drawn as a table: on a
     * notice every row repeated the sentence above it (owner, 20 Dec).
     */
    chips?: { label: string; detail: string }[];
    /** Its one link, as a button, with any words above it. */
    button?: { label: string; line?: Run[]; secret?: true };
    /**
     * Locked buttons onto one secret link, each its own detail (the
     * reminder's Move and Cancel, DEC-314); one with no link in a case is
     * drawn as nothing.
     */
    buttons?: { label: string; detail: string }[];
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
const PLAN_AT = [t("Your "), d("plan"), t(" at "), d("business")];
const MEMBERSHIP_AT = [t("Your membership at "), d("business")];
const PLAN_FACTS = [{ label: "Plan", detail: "plan" }];
const PACK_FACTS = [
    { label: "Pack", detail: "pack" },
    { label: "Left", detail: "credits" },
    { label: "Use by", detail: "useBy" },
];

const REMINDER_FACTS = [
    { label: "Class or session", detail: "service" },
    { label: "When", detail: "span" },
    { label: "Coach", detail: "staff" },
    { label: "Where", detail: "address" },
];
const REMINDER_BUTTONS = [
    { label: "Move to another time", detail: "moveLink" },
    { label: "Cancel my place", detail: "cancelLink" },
    { label: "I can't come: free up my place", detail: "freeUpLink" },
    { label: "Get directions", detail: "mapLink" },
];

export const NOTICE_WORDS: Record<NoticeTemplate, NoticeWords> = {
    BOOKING_REMINDER: {
        heading: [t("See you "), d("whenInline")],
        subject: [
            d("whenShort"),
            t(": "),
            d("service"),
            t(" at "),
            d("business"),
        ],
        preview: [d("rule")],
        // Today's words pick by case (the free-cancel rule, the line the
        // business writes): one detail, as DEC-309 has it.
        sentence: [d("lead")],
        chips: REMINDER_FACTS,
        buttons: REMINDER_BUTTONS,
        button: {
            label: "Open your booking",
            line: [d("linkLine")],
            secret: true,
        },
    },
    BOOKING_REMINDER_SOON: {
        heading: [t("See you at "), d("time")],
        subject: [
            d("whenShort"),
            t(": "),
            d("service"),
            t(" at "),
            d("business"),
        ],
        preview: [d("rule")],
        sentence: [d("lead")],
        chips: REMINDER_FACTS,
        buttons: REMINDER_BUTTONS,
        button: {
            label: "Open your booking",
            line: [d("linkLine")],
            secret: true,
        },
    },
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
        chips: BOOKING_FACTS,
        button: BOOKING_BUTTON,
    },
    BOOKING_MOVED: {
        heading: [t("Your booking has moved")],
        subject: [
            t("Your booking with "),
            d("business"),
            t(" "),
            d("moveSubject"),
        ],
        preview: [d("service"), t(" is now on "), d("when"), t(".")],
        sentence: [d("moveSentence")],
        chips: BOOKING_FACTS,
        button: BOOKING_BUTTON,
    },
    BOOKING_CANCELLED: {
        heading: [t("Your booking is cancelled")],
        subject: [d("cancelSubject")],
        sentence: [d("cancelSentence"), d("money")],
        chips: BOOKING_FACTS,
    },
    BOOKING_LAPSED: {
        heading: [t("Your booking was released")],
        subject: [t("Your booking with "), d("business"), t(" was released")],
        sentence: [
            t("We released your "),
            d("service"),
            t(" on "),
            d("when"),
            t(" because it wasn't paid in time."),
        ],
        chips: BOOKING_FACTS,
        button: { label: "Book again" },
    },
    // A booking request (DEC-307): received, turned down, or not confirmed
    // in time. Received has no button: the confirmation that follows has it.
    BOOKING_REQUESTED: {
        heading: [t("We've got your request")],
        subject: [t("Your request with "), d("business"), t(" is in")],
        sentence: [
            t("We've got your request for "),
            d("service"),
            t(" on "),
            d("when"),
            t(". "),
            d("business"),
            t(" will confirm it soon."),
        ],
        chips: BOOKING_FACTS,
    },
    BOOKING_REQUEST_DECLINED: {
        heading: [t("Your request wasn't taken")],
        subject: [d("business"), t(" couldn't take your request")],
        sentence: [
            t("Sorry, "),
            d("business"),
            t(" couldn't take your request for "),
            d("service"),
            t(" on "),
            d("when"),
            t(". You can book another time."),
        ],
        chips: BOOKING_FACTS,
        button: { label: "Book again" },
    },
    BOOKING_REQUEST_EXPIRED: {
        heading: [t("Your request wasn't confirmed in time")],
        subject: [
            t("Your request with "),
            d("business"),
            t(" wasn't confirmed in time"),
        ],
        sentence: [
            t("Sorry, "),
            d("business"),
            t(" couldn't confirm your request for "),
            d("service"),
            t(" on "),
            d("when"),
            t(" in time, so it has been cancelled. You can book another time."),
        ],
        chips: BOOKING_FACTS,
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
        chips: [
            { label: "Class", detail: "service" },
            { label: "When", detail: "when" },
            { label: "Held until", detail: "heldUntil" },
        ],
        button: { label: "Book your place before then" },
    },
    BATCH_PLACE_OFFER: {
        heading: [t("A place opened up")],
        subject: [t("A place opened in "), d("batch")],
        preview: [t("It's held for you until "), d("heldUntil"), t(".")],
        sentence: [
            t("A place opened in "),
            d("batch"),
            t(". It's held for you until "),
            d("heldUntil"),
            t("."),
        ],
        chips: [
            { label: "Batch", detail: "batch" },
            { label: "Held until", detail: "heldUntil" },
        ],
        button: { label: "Take your place before then" },
    },
    BATCH_JOIN_APPROVED: {
        heading: [t("You have a place")],
        subject: [t("You have a place in "), d("batch")],
        preview: [d("business"), t(" said yes.")],
        sentence: [
            d("business"),
            t(" said yes. You have a place in "),
            d("batch"),
            t("."),
        ],
        chips: [{ label: "Batch", detail: "batch" }],
        button: { label: "See your bookings" },
    },
    BATCH_JOIN_DECLINED: {
        heading: [t("Your request was turned down")],
        subject: [t("Your request to join "), d("batch")],
        preview: [t("Nothing was taken from your membership or pack.")],
        sentence: [
            d("business"),
            t(" turned down your request to join "),
            d("batch"),
            t(". Nothing was taken from your membership or pack."),
        ],
        chips: [{ label: "Batch", detail: "batch" }],
        button: { label: "See your bookings" },
    },
    BATCH_LEFT: {
        heading: [t("Your place in the batch has ended")],
        subject: [t("You're no longer in "), d("batch")],
        preview: [
            t("Its classes after "),
            d("keptUntil"),
            t(" are no longer booked."),
        ],
        sentence: [
            t("You're no longer in "),
            d("batch"),
            t(". Its classes after "),
            d("keptUntil"),
            t(" are no longer booked for you."),
        ],
        chips: [
            { label: "Batch", detail: "batch" },
            { label: "Booked until", detail: "keptUntil" },
        ],
        button: { label: "See your bookings" },
    },
    CHECK_IN: {
        heading: [t("You're checked in")],
        subject: [t("You're checked in at "), d("business")],
        preview: [t("Checked in at "), d("checkedInAt"), t(".")],
        sentence: [
            t("You checked in at "),
            d("business"),
            t(" at "),
            d("checkedInAt"),
            t("."),
            d("endedLine"),
        ],
        chips: [{ label: "Checked in at", detail: "checkedInAt" }],
        button: { label: "See your visits" },
    },
    WAITLIST_CLASS_CANCELLED: {
        heading: [t("Your class is cancelled")],
        subject: [d("business"), t(" cancelled "), d("service")],
        sentence: [
            d("business"),
            t(" has cancelled "),
            d("service"),
            t(" on "),
            d("when"),
            t("."),
            d("reason"),
            t(" You were on the waitlist, so there's nothing you need to do."),
        ],
        chips: [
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
            t(", with "),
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
        chips: [{ label: "Course", detail: "course" }],
    },
    PACK_LOW: {
        heading: [t("Your pack is nearly used up")],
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
        chips: PACK_FACTS,
    },
    PACK_EXPIRING: {
        heading: [t("Your pack expires soon")],
        subject: [
            t("Your "),
            d("pack"),
            t(" at "),
            d("business"),
            t(" expires on "),
            d("useBy"),
        ],
        sentence: [
            t("Your "),
            d("pack"),
            t(" expires on "),
            d("useBy"),
            t(". You have "),
            d("credits"),
            t(" left, so book before then."),
        ],
        chips: PACK_FACTS,
    },
    ORDER_PLACED: {
        heading: [t("Thanks for your order")],
        subject: ORDER_SUBJECT,
        preview: [t("Order "), d("number"), d("payment")],
        sentence: [
            t("We have your order "),
            d("number"),
            d("payment"),
            d("next"),
        ],
        chips: ORDER_FACTS,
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
        chips: ORDER_FACTS,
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
        chips: ORDER_FACTS,
        button: { label: "Track your order" },
    },
    ORDER_DELIVERED: {
        heading: [t("Your order was delivered")],
        subject: [...ORDER_SUBJECT, t(" has been delivered")],
        sentence: [t("Your order "), d("number"), t(" has been delivered.")],
        chips: ORDER_FACTS,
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
        chips: ORDER_FACTS,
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
        chips: ORDER_FACTS,
        button: { label: "Track your parcel" },
    },
    MEMBERSHIP_JOINED: {
        heading: [t("Welcome to "), d("plan")],
        subject: [t("Welcome to "), d("plan"), t(" at "), d("business")],
        sentence: [
            t("You've joined "),
            d("plan"),
            d("atPrice"),
            t(". "),
            d("startLine"),
            d("classesLine"),
        ],
        chips: PLAN_FACTS,
    },
    MEMBERSHIP_PAUSED: {
        heading: [t("Your "), d("plan"), t(" is paused")],
        subject: [...PLAN_AT, t(" is paused")],
        sentence: [t("Your membership is paused"), d("pauseRest")],
        chips: PLAN_FACTS,
    },
    MEMBERSHIP_RESUMED: {
        heading: [t("Your "), d("plan"), t(" has started again")],
        subject: [...PLAN_AT, t(" has started again")],
        sentence: [
            t("Your membership has started again, and your classes are back."),
            d("renewsLine"),
        ],
        chips: [...PLAN_FACTS, { label: "Renews on", detail: "renewsOn" }],
    },
    MEMBERSHIP_PLAN_CHANGED: {
        heading: [t("About your membership plan")],
        subject: [...MEMBERSHIP_AT, t(" "), d("planChange")],
        sentence: [d("planSentence")],
    },
    MEMBERSHIP_CANCELLED: {
        heading: [t("Your "), d("plan"), t(" is cancelled")],
        subject: [...PLAN_AT, t(" is cancelled")],
        sentence: [t("Your membership "), d("cancelRest")],
        chips: PLAN_FACTS,
    },
    MEMBERSHIP_KEPT: {
        heading: [t("Your "), d("plan"), t(" won't end after all")],
        subject: [...PLAN_AT, t(" won't end after all")],
        sentence: [t("Your membership won't end after all."), d("renewsLine")],
        chips: PLAN_FACTS,
    },
    MEMBERSHIP_ENDING: {
        heading: [t("Your "), d("plan"), t(" ends soon")],
        subject: [...PLAN_AT, t(" ends on "), d("endsOn")],
        sentence: [
            t("Your membership ends on "),
            d("endsOn"),
            t("."),
            d("endingRest"),
        ],
        chips: [...PLAN_FACTS, { label: "Ends on", detail: "endsOn" }],
        button: { label: "Send us a message" },
    },
    AUTOPAY_FAILED: {
        heading: [t("Your autopay payment didn't go through")],
        subject: [t("We couldn't take your payment for "), d("plan")],
        sentence: [
            t("We couldn't take "),
            d("amount"),
            t(" for "),
            d("plan"),
            t(" by autopay."),
        ],
        chips: [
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
            t("On "),
            d("day"),
            t(", your autopay will take "),
            d("amount"),
            t(" from your bank account to renew "),
            d("plan"),
            t(". If anything looks wrong, ask "),
            d("business"),
            t(" before then."),
        ],
        chips: [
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
            t(". It usually takes 5 to 7 working days."),
        ],
        chips: [{ label: "Amount", detail: "amount" }],
    },
    THREAD_REPLY: {
        heading: [t("You have a reply")],
        subject: [d("business"), t(" replied to your message")],
        sentence: [d("business"), t(" replied to your message.")],
        quote: true,
        button: { label: "Read and reply" },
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
        heading: [t("It's back in stock")],
        subject: [d("product"), t(" is back at "), d("business")],
        sentence: [
            d("product"),
            t(" is back at "),
            d("business"),
            t(
                ". You asked us to let you know, so this is the only email you'll get about it.",
            ),
        ],
        chips: [{ label: "Product", detail: "product" }],
        button: { label: "See it in the shop" },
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
            t(" is back. We'll email you once, when it's back."),
        ],
        chips: [{ label: "Product", detail: "product" }],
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
    for (const b of w.buttons ?? []) {
        blocks.push({
            type: "button",
            id: b.detail,
            locked: true,
            label: b.label,
            href: { detail: b.detail },
        });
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
        ...new Set([
            ...[
                ...JSON.stringify(noticeDocument(kind)).matchAll(
                    /"detail":"(\w+)"/g,
                ),
            ].map((m) => m[1]),
            ...(NOTICE_WORDS[kind].chips ?? []).map((c) => c.detail),
        ]),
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
        // A reminder's one link is the signed one, else its account page;
        // the map is its own button.
        ...(vars.kind === "BOOKING_REMINDER" ||
        vars.kind === "BOOKING_REMINDER_SOON"
            ? (() => {
                  const own =
                      secretLead !== null
                          ? { lead: secretLead, url: SECRET_LINK_SLOT }
                          : backLink(vars);
                  return { linkLine: own?.lead ?? "", link: own?.url ?? "" };
              })()
            : {}),
        // The signed link's buttons (DEC-314): each page it opens, or none.
        ...Object.fromEntries(
            (secretLead !== null
                ? (def.secretLink?.actions?.(vars) ?? [])
                : []
            ).map((a) => [a.detail, `${SECRET_LINK_SLOT}?${a.query}`]),
        ),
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
        case "BOOKING_LAPSED":
        case "BOOKING_REQUESTED":
        case "BOOKING_REQUEST_DECLINED":
        case "BOOKING_REQUEST_EXPIRED": {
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
        case "BOOKING_REMINDER":
        case "BOOKING_REMINDER_SOON": {
            const r = vars.reminder;
            const zone = r.timeZone;
            return {
                service: r.service,
                staff: r.staff ?? "",
                withStaff: withWord(r.staff),
                whenShort: reminderWhen(r),
                whenInline: reminderWhenInline(r),
                time: timeWords(r.startAt, zone),
                span: spanWords(r),
                rule: ruleLine(r) ?? "",
                lead: def.sentence(vars),
                address: r.address ?? "",
                mapLink: mapLink(r.address) ?? "",
                moveLink: "",
                cancelLink: "",
                freeUpLink: "",
            };
        }
        case "WAITLIST_OFFER": {
            const w = vars.waitlist;
            return {
                service: w.service,
                when: noticeWhen(w.startAt, w.timeZone),
                heldUntil: noticeWhen(w.heldUntil, w.timeZone),
            };
        }
        case "CHECK_IN": {
            const c = vars.checkIn;
            return {
                checkedInAt: timeWords(c.at, c.timeZone),
                endedLine: endedWords(c),
            };
        }
        case "BATCH_PLACE_OFFER": {
            const b = vars.batchOffer;
            return {
                batch: b.batch,
                heldUntil: noticeWhen(b.heldUntil, b.timeZone),
            };
        }
        case "BATCH_JOIN_APPROVED":
        case "BATCH_JOIN_DECLINED":
            return { batch: vars.batchJoin.batch };
        case "BATCH_LEFT":
            return {
                batch: vars.batchJoin.batch,
                keptUntil: keptUntilWords(vars.batchJoin),
            };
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
            };
        }
        case "BACK_IN_STOCK":
        case "BACK_IN_STOCK_WAITING":
            return { product: vars.stock.product };
        case "MEMBERSHIP_ENDING":
            return {
                plan: vars.ending.plan,
                endsOn: endsOn(vars.ending),
                endingRest: endingRest(vars.ending),
            };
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
    const renews = nextLine(m);
    return {
        plan: m.plan,
        atPrice: price ? `, at ${price}` : "",
        startLine:
            m.variant === "STARTS_LATER"
                ? `It starts on ${on(m)}, and nothing is charged before then.`
                : renews,
        classesLine: classesWords(m),
        pauseRest: pauseRest(m),
        renewsOn: on(m),
        renewsLine: m.on ? ` ${renews}` : "",
        cancelRest: cancelRest(m),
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

/** What a business's reminder choices change in the sample. */
export type ReminderSample = Partial<
    Pick<BookingReminderVars, "staff" | "address" | "ownLine" | "links">
> & { freeCancelHours?: number | null };

/**
 * A notice's details for previews and test sends: sample customer Meera,
 * example.com links, and the business's own name in its sentence.
 */
export function noticeSampleDetails(
    kind: NoticeTemplate,
    currency: string,
    business: string,
    /** A reminder's choices, for the Reminders screen's preview. */
    reminder: ReminderSample = {},
): Record<string, string> {
    const vars = noticeSample(kind, {
        business,
        currency,
        timeZone: "UTC",
        now: SAMPLE_NOW,
    });
    if ("reminder" in vars) {
        const { freeCancelHours, ...change } = reminder;
        Object.assign(vars.reminder, change);
        if (freeCancelHours !== undefined) {
            vars.reminder.freeUntil =
                freeCancelHours === null
                    ? null
                    : new Date(
                          vars.reminder.startAt.getTime() -
                              freeCancelHours * 3_600_000,
                      );
        }
    }
    const sample = noticeDetails(vars);
    // A slot is filled at send time: a preview reads an example link.
    return Object.fromEntries(
        Object.entries(sample).map(([k, v]) => [
            k,
            v.startsWith(SECRET_LINK_SLOT)
                ? `${SITE}/link${v.slice(SECRET_LINK_SLOT.length)}`
                : v,
        ]),
    );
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
        case "BOOKING_REQUESTED":
        case "BOOKING_REQUEST_DECLINED":
        case "BOOKING_REQUEST_EXPIRED":
            return { kind, booking };
        case "BOOKING_MOVED":
            return {
                kind,
                booking: { ...booking, fromStartAt: days(s.now, 2) },
            };
        case "WAITLIST_OFFER":
        case "WAITLIST_CLASS_CANCELLED":
            return { kind, waitlist };
        case "CHECK_IN":
            return {
                kind,
                checkIn: {
                    business,
                    firstName,
                    at: s.now,
                    timeZone,
                    ended: null,
                    link: `${SITE}/account`,
                },
            };
        case "BATCH_PLACE_OFFER":
            return {
                kind,
                batchOffer: {
                    business,
                    firstName,
                    batch: "Morning strength",
                    heldUntil: days(s.now, 1),
                    timeZone,
                    link: `${SITE}/account/bookings`,
                },
            };
        case "BATCH_JOIN_APPROVED":
        case "BATCH_JOIN_DECLINED":
        case "BATCH_LEFT":
            return {
                kind,
                batchJoin: {
                    business,
                    firstName,
                    batch: "Morning strength",
                    keptUntil: kind === "BATCH_LEFT" ? days(s.now, 3) : null,
                    timeZone,
                    link: `${SITE}/account/bookings`,
                },
            };
        case "BOOKING_REMINDER":
        case "BOOKING_REMINDER_SOON": {
            const soon = kind === "BOOKING_REMINDER_SOON";
            const startAt = new Date(
                s.now.getTime() + (soon ? 2 : 24) * 3_600_000,
            );
            return {
                kind,
                reminder: {
                    business,
                    firstName,
                    service: "Morning class",
                    staff: "Vikram",
                    isClass: true,
                    startAt,
                    endAt: new Date(startAt.getTime() + 3_600_000),
                    timeZone,
                    sentAt: s.now,
                    freeUntil: new Date(startAt.getTime() - 12 * 3_600_000),
                    late: soon,
                    hideCancel: false,
                    links: "LINK",
                    onSite: true,
                    address: null,
                    ownLine: null,
                    paidWith: null,
                },
            };
        }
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
