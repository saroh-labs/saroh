import type { EmailBlock, EmailDocument, Run } from "@saroh/email-blocks";

import { moneyWordsMinor } from "../../../common/words-format";
import type {
    AutopayCancelledVars,
    AutopayLinkMailVars,
    InvoiceMailVars,
    NoticeTemplate,
    ReceiptMailVars,
    ReviewInvitationVars,
} from "../transactional";
import {
    HOW_TO_PAY_SLOT,
    isNoticeTemplate,
    NOTICE_TEMPLATES,
    SECRET_LINK_SLOT,
    TRANSACTIONAL_TEMPLATES,
} from "../transactional";
import {
    noticeDetailLabels,
    noticeDocument,
    noticeSampleDetails,
} from "./notice-defaults";

/**
 * Saroh's own words for the emails a business can edit (ADR-012, U7): one
 * structured document per message, saying what today's renderers say
 * (`transactional.ts`, and `renderNotice` for the notices, in
 * `notice-defaults.ts`). No stored row, or a broken one, and these (for
 * previews) or today's code (for sends) go.
 *
 * Every email a business sends its customers (owner, 20 Dec), and the site
 * sign-in code while the business's own email service sends it (owner,
 * 16 Dec: sent by Saroh, Saroh's words; the business's service, its words).
 * A sentence today's code picks by case (overdue or not, pay link or view
 * link) is one detail here, so an edited email still says the right thing
 * in every case.
 */
export const EDITABLE_MESSAGES = [
    ...TRANSACTIONAL_TEMPLATES,
    "SIGN_IN_CODE",
] as const;
export type EditableMessage = (typeof EDITABLE_MESSAGES)[number];

export function isEditableMessage(value: unknown): value is EditableMessage {
    return (EDITABLE_MESSAGES as readonly unknown[]).includes(value);
}

/** A detail an email can carry: a chip in the editor, a value when sent. */
export interface EmailDetail {
    key: string;
    label: string;
    /** For previews and test sends (sample customer Meera, example.com links). */
    sample: string;
    /** A money detail's sample, in minor units, worded in the business's currency. */
    money?: number;
}

const COMMON: EmailDetail[] = [
    { key: "firstName", label: "First name", sample: "Meera" },
    { key: "business", label: "Business name", sample: "Prana Yoga Studio" },
    { key: "number", label: "Invoice number", sample: "INV-0042" },
    { key: "total", label: "Invoice total", sample: "", money: 240000 },
];

const INVOICE_LINK: EmailDetail[] = [
    { key: "dueOn", label: "Due date", sample: "3 Jan 2027" },
    {
        key: "payLine",
        label: "How to pay or view it",
        sample: "You can pay it by UPI or card here:",
    },
    { key: "howToPayIntro", label: "How to pay us, heading", sample: "" },
    { key: "howToPay", label: "How to pay us", sample: "" },
    {
        key: "payLink",
        label: "Invoice link",
        sample: "https://pay.example.com/invoice/sample",
    },
];

/** The details of the messages that aren't notices (those are `notice-defaults.ts`). */
type WorkedMessage = Exclude<EditableMessage, NoticeTemplate>;

const MESSAGE_DETAILS: Record<WorkedMessage, readonly EmailDetail[]> = {
    INVOICE_SENT: [...COMMON, ...INVOICE_LINK],
    INVOICE_REMINDER: [
        ...COMMON,
        ...INVOICE_LINK,
        {
            key: "dueWords",
            label: "Whether it is overdue",
            sample: "is still to be paid, by 3 Jan 2027",
        },
        { key: "dueSuffix", label: "Was due (when overdue)", sample: "" },
    ],
    INVOICE_PAYMENT_RECEIVED: [
        ...COMMON,
        {
            key: "amount",
            label: "Payment amount",
            sample: "",
            money: 120000,
        },
        { key: "paidHow", label: "How they paid", sample: " by UPI" },
        { key: "receivedOn", label: "Received on", sample: "12 Jan 2027" },
        {
            key: "paidSoFar",
            label: "Paid so far",
            sample: "",
            money: 120000,
        },
        {
            key: "leftToPay",
            label: "Left to pay",
            sample: "",
            money: 120000,
        },
        { key: "paidLine", label: "Paid in full", sample: "" },
        { key: "packLine", label: "What a pack bought", sample: "" },
    ],
    SIGN_IN_CODE: [
        {
            key: "business",
            label: "Business name",
            sample: "Prana Yoga Studio",
        },
        { key: "minutes", label: "Minutes it lasts", sample: "10" },
        { key: "code", label: "Code", sample: "482913" },
    ],
    AUTOPAY_SET_UP_LINK: [
        { key: "firstName", label: "First name", sample: "Meera" },
        {
            key: "business",
            label: "Business name",
            sample: "Prana Yoga Studio",
        },
        { key: "plan", label: "Plan", sample: "Monthly membership" },
        { key: "method", label: "How it's paid", sample: "UPI" },
        { key: "limit", label: "Most it takes", sample: "", money: 240000 },
        { key: "checkLine", label: "The bank's check", sample: "" },
        { key: "expiresOn", label: "Link works until", sample: "11 Jan 2027" },
        {
            key: "setUpLink",
            label: "Set-up link",
            sample: "https://example.com/autopay/sample",
        },
    ],
    AUTOPAY_CANCELLED: [
        { key: "firstName", label: "First name", sample: "Meera" },
        {
            key: "business",
            label: "Business name",
            sample: "Prana Yoga Studio",
        },
        { key: "plan", label: "Plan", sample: "Monthly membership" },
        {
            key: "nextLine",
            label: "How the next renewal is paid",
            sample: "Your plan carries on. From your next renewal, Prana Yoga Studio will email you an invoice with a link to pay.",
        },
    ],
    REVIEW_INVITATION: [
        {
            key: "business",
            label: "Business name",
            sample: "Prana Yoga Studio",
        },
        { key: "days", label: "Days the link works", sample: "30" },
        {
            key: "reviewLink",
            label: "Review link",
            sample: "https://example.com/review/sample",
        },
    ],
};

const t = (text: string): Run => ({ text });
const d = (detail: string): Run => ({ detail });

const invoiceFacts: EmailBlock = {
    type: "facts",
    id: "invoice",
    locked: true,
    rows: [
        { label: "Invoice", detail: "number" },
        { label: "Due", detail: "dueOn" },
    ],
    total: { label: "Amount", detail: "total" },
};

/** The paragraphs that name how to pay, then the line and the button. */
const payBlocks: EmailBlock[] = [
    {
        type: "text",
        id: "how-to-pay",
        paragraphs: [[d("howToPayIntro")], [d("howToPay")]],
    },
    { type: "text", id: "pay-line", paragraphs: [[d("payLine")]] },
    {
        type: "button",
        id: "pay",
        locked: true,
        label: "Open invoice",
        href: { detail: "payLink" },
    },
];

const WORKED: Record<WorkedMessage, EmailDocument> = {
    INVOICE_SENT: {
        subject: [
            t("Invoice "),
            d("number"),
            t(" from "),
            d("business"),
            t(": "),
            d("total"),
        ],
        preview: [
            d("business"),
            t(" has sent you invoice "),
            d("number"),
            t("."),
        ],
        blocks: [
            {
                type: "text",
                id: "intro",
                paragraphs: [
                    [t("Hi "), d("firstName"), t(",")],
                    [
                        d("business"),
                        t(" has sent you invoice "),
                        d("number"),
                        t(" for "),
                        d("total"),
                        t("."),
                    ],
                ],
            },
            invoiceFacts,
            ...payBlocks,
        ],
    },
    INVOICE_REMINDER: {
        subject: [
            t("Reminder: invoice "),
            d("number"),
            t(" from "),
            d("business"),
            d("dueSuffix"),
        ],
        blocks: [
            {
                type: "text",
                id: "intro",
                paragraphs: [
                    [t("Hi "), d("firstName"), t(",")],
                    [
                        t("Invoice "),
                        d("number"),
                        t(" for "),
                        d("total"),
                        t(" "),
                        d("dueWords"),
                        t("."),
                    ],
                ],
            },
            invoiceFacts,
            ...payBlocks,
            {
                type: "text",
                id: "already-paid",
                paragraphs: [
                    [
                        t(
                            "If you've already paid, thank you, and please ignore this.",
                        ),
                    ],
                ],
            },
        ],
    },
    // No link: a link would retire the one the customer already has (DEC-110).
    INVOICE_PAYMENT_RECEIVED: {
        subject: [t("Receipt for "), d("amount"), t(" from "), d("business")],
        blocks: [
            {
                type: "text",
                id: "intro",
                paragraphs: [
                    [t("Hi "), d("firstName"), t(",")],
                    [
                        t("Thank you. "),
                        d("business"),
                        t(" has received your payment of "),
                        d("amount"),
                        d("paidHow"),
                        t(" on "),
                        d("receivedOn"),
                        t(", for invoice "),
                        d("number"),
                        t("."),
                    ],
                ],
            },
            {
                type: "facts",
                id: "payment",
                locked: true,
                rows: [
                    { label: "Invoice", detail: "number" },
                    { label: "Paid so far", detail: "paidSoFar" },
                    { label: "Invoice total", detail: "total" },
                ],
                total: { label: "Left to pay", detail: "leftToPay" },
            },
            {
                type: "text",
                id: "paid",
                paragraphs: [[d("paidLine")], [d("packLine")]],
            },
        ],
    },
    // The code is only ever the locked `code` block (`lockedProblem`).
    SIGN_IN_CODE: {
        subject: [t("Your code for "), d("business")],
        preview: [t("Enter it on "), d("business"), t("'s website.")],
        blocks: [
            {
                type: "heading",
                id: "heading",
                runs: [t("Your code for "), d("business")],
            },
            {
                type: "text",
                id: "lead",
                paragraphs: [
                    [
                        t("Enter this code on "),
                        d("business"),
                        t("'s website to confirm it's you."),
                    ],
                ],
            },
            { type: "code", id: "code", locked: true, detail: "code" },
            {
                type: "text",
                id: "expiry",
                size: "small",
                paragraphs: [
                    [
                        t("This code expires in "),
                        d("minutes"),
                        t(
                            " minutes. If you didn't ask for it, you can ignore this email.",
                        ),
                    ],
                ],
            },
        ],
    },
    // The set-up link is the provider's page, a secret link: locked.
    AUTOPAY_SET_UP_LINK: {
        subject: [
            t("Turn on autopay for "),
            d("plan"),
            t(" with "),
            d("business"),
        ],
        blocks: [
            {
                type: "text",
                id: "intro",
                paragraphs: [
                    [t("Hi "), d("firstName"), t(",")],
                    [
                        d("business"),
                        t(" has sent you a link to turn on autopay for "),
                        d("plan"),
                        t(". Once it's on, each renewal is paid from your "),
                        d("method"),
                        t(", up to "),
                        d("limit"),
                        t(" a time. You can ask "),
                        d("business"),
                        t(" to cancel it whenever you like."),
                    ],
                    [d("checkLine")],
                ],
            },
            {
                type: "button",
                id: "set-up",
                locked: true,
                label: "Turn on autopay",
                href: { detail: "setUpLink" },
            },
            {
                type: "text",
                id: "expiry",
                paragraphs: [
                    [t("The link works until "), d("expiresOn"), t(".")],
                ],
            },
        ],
    },
    AUTOPAY_CANCELLED: {
        subject: [t("Autopay for "), d("plan"), t(" is off")],
        blocks: [
            {
                type: "text",
                id: "intro",
                paragraphs: [
                    [t("Hi "), d("firstName"), t(",")],
                    [
                        d("business"),
                        t(" has turned off autopay for "),
                        d("plan"),
                        t(". Nothing more will be taken automatically."),
                    ],
                    [d("nextLine")],
                ],
            },
        ],
    },
    // The review link is a secret link, like a pay link: locked.
    REVIEW_INVITATION: {
        subject: [t("How was your order from "), d("business"), t("?")],
        blocks: [
            {
                type: "text",
                id: "intro",
                paragraphs: [
                    [t("How was your order?")],
                    [
                        d("business"),
                        t(
                            " would love to know what you thought of your order. It only takes a minute, and you can review each item. The link works for ",
                        ),
                        d("days"),
                        t(" days."),
                    ],
                ],
            },
            {
                type: "button",
                id: "review",
                locked: true,
                label: "Leave a review",
                href: { detail: "reviewLink" },
            },
        ],
    },
};

const DEFAULTS: Record<EditableMessage, EmailDocument> = {
    ...WORKED,
    ...(Object.fromEntries(
        NOTICE_TEMPLATES.map((kind) => [kind, noticeDocument(kind)]),
    ) as Record<NoticeTemplate, EmailDocument>),
};

/** Saroh's document for a message: a fresh copy, safe to change. */
export function defaultDocument(message: EditableMessage): EmailDocument {
    return structuredClone(DEFAULTS[message]);
}

/** Sample details for previews and test sends. */
export function sampleDetails(
    message: EditableMessage,
    currency: string,
    businessName?: string,
): Record<string, string> {
    return Object.fromEntries(
        detailsWithSamples(message, currency, businessName).map((x) => [
            x.key,
            x.sample,
        ]),
    );
}

/** A message's details, money samples worded in `currency`. */
export function detailsWithSamples(
    message: EditableMessage,
    currency: string,
    businessName?: string,
): EmailDetail[] {
    if (isNoticeTemplate(message)) {
        const sample = noticeSampleDetails(
            message,
            currency,
            businessName ?? "Prana Yoga Studio",
        );
        return noticeDetailLabels(message).map((x) => ({
            ...x,
            sample: sample[x.key] ?? "",
        }));
    }
    // The business's own name, never the sample's: a preview is its email.
    return MESSAGE_DETAILS[message].map(({ money, ...x }) =>
        money !== undefined
            ? { ...x, sample: moneyWordsMinor(money, currency) }
            : x.key === "business" && businessName
              ? { ...x, sample: businessName }
              : x,
    );
}

/**
 * Why a business's document can't be saved for `message`: a locked block of
 * Saroh's default (the invoice's facts, its button, the code) is missing, or
 * is no longer the same kind of block. Null when every one is there.
 *
 * A sign-in code shows only in its locked block, once: never in the subject,
 * a link, a button or a second place, so it can't be sent anywhere else.
 */
export function lockedProblem(
    message: EditableMessage,
    doc: EmailDocument,
): string | null {
    if (message === "SIGN_IN_CODE") {
        const block = doc.blocks.find((b) => b.id === "code");
        const uses = JSON.stringify(doc).match(/"detail":"code"/g) ?? [];
        return block?.type === "code" &&
            block.detail === "code" &&
            uses.length === 1
            ? null
            : "This email has to show the code once, in its code block.";
    }
    for (const block of DEFAULTS[message].blocks) {
        if (!("locked" in block) || !block.locked) continue;
        const kept = doc.blocks.find((b) => b.id === block.id);
        // A locked button keeps its link (the pay link, a stop link).
        const sameLink =
            block.type !== "button" ||
            (kept?.type === "button" &&
                "detail" in kept.href &&
                "detail" in block.href &&
                kept.href.detail === block.href.detail);
        if (kept?.type !== block.type || !sameLink) {
            return message.startsWith("INVOICE_")
                ? "This email has to keep its invoice details and button."
                : "This email has to keep its button and its link.";
        }
    }
    return null;
}

/** The details an invoice or reminder carries, worded as today's code words them. */
export function invoiceDetails(
    template: "INVOICE_SENT" | "INVOICE_REMINDER",
    vars: InvoiceMailVars,
): Record<string, string> {
    const due = vars.dueOn ?? "";
    const overdue = vars.overdue && due !== "";
    const howToPay = vars.payOnline === false && vars.howToPay === true;
    return {
        // shortcut: "Hi there," where today's says "Hello," for a nameless
        // bill-to; a per-detail fallback comes with the editor's chips.
        firstName: vars.firstName ?? "there",
        business: vars.business,
        number: vars.number,
        total: vars.total,
        dueOn: due,
        dueWords: overdue
            ? `was due on ${due} and hasn't been paid yet`
            : `is still to be paid${due ? `, by ${due}` : ""}`,
        dueSuffix:
            template === "INVOICE_REMINDER" && overdue ? ` was due ${due}` : "",
        payLine:
            vars.payOnline === false
                ? vars.payWays
                    ? `You can view it, download a copy and see how to pay ${vars.business} ${vars.payWays} here:`
                    : "You can view it and download a copy here:"
                : "You can pay it by UPI or card here:",
        howToPayIntro: howToPay ? `How to pay ${vars.business}:` : "",
        // Slots, filled by the send job: the stored body never holds the link
        // or the account lines.
        howToPay: howToPay ? HOW_TO_PAY_SLOT : "",
        payLink: SECRET_LINK_SLOT,
    };
}

/** The details a payment receipt carries. */
export function receiptDetails(vars: ReceiptMailVars): Record<string, string> {
    return {
        firstName: vars.firstName ?? "there",
        business: vars.business,
        number: vars.number,
        total: vars.total,
        amount: vars.amount,
        paidHow: vars.method ? ` ${vars.method}` : "",
        receivedOn: vars.receivedOn,
        paidSoFar: vars.paidSoFar,
        leftToPay: vars.leftToPay,
        paidLine: vars.paidInFull
            ? `Invoice ${vars.number} is now paid in full (${vars.total}).`
            : "",
        packLine: vars.pack ? `${vars.pack}.` : "",
    };
}

/** The details the autopay set-up email carries. */
export function autopaySetupDetails(
    vars: AutopayLinkMailVars,
): Record<string, string> {
    return {
        firstName: vars.firstName ?? "there",
        business: vars.business,
        plan: vars.plan,
        method: vars.method,
        limit: vars.limit,
        checkLine: vars.check
            ? `To switch it on, your bank needs a ${vars.check} check. It's refunded straight away and is back in your account in 5 to 7 working days.`
            : "",
        expiresOn: vars.expiresOn,
        // A slot, filled by the send job: the stored body never holds it.
        setUpLink: SECRET_LINK_SLOT,
    };
}

/** The details the autopay-cancelled email carries. */
export function autopayCancelledDetails(
    vars: AutopayCancelledVars,
): Record<string, string> {
    return {
        firstName: vars.firstName ?? "there",
        business: vars.business,
        plan: vars.plan,
        nextLine: vars.invoiceSent
            ? `Your plan carries on. From your next renewal, ${vars.business} will email you an invoice with a link to pay.`
            : `Your plan carries on. From your next renewal, ${vars.business} will tell you how to pay.`,
    };
}

/** The details the review invitation carries. */
export function reviewDetails(
    vars: ReviewInvitationVars,
): Record<string, string> {
    return {
        business: vars.store,
        days: String(vars.days),
        reviewLink: SECRET_LINK_SLOT,
    };
}
