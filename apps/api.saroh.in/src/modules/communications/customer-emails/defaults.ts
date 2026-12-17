import type { EmailBlock, EmailDocument, Run } from "@saroh/email-blocks";

import { moneyWordsMinor } from "../../../common/words-format";
import type { InvoiceMailVars, ReceiptMailVars } from "../transactional";
import { HOW_TO_PAY_SLOT, SECRET_LINK_SLOT } from "../transactional";

/**
 * Saroh's own words for the emails a business can edit (ADR-012, U7): one
 * structured document per message, saying what `renderTransactional` and
 * `renderInvoiceReceipt` say today. No stored row, or a broken one, and
 * these (for previews) or today's code (for sends) go.
 *
 * v1 is the invoice family, and the site sign-in code while the business's
 * own email service sends it (owner, 16 Dec: sent by Saroh, Saroh's words;
 * the business's service, its words). A sentence today's code picks by case
 * (overdue or not, pay link or view link) is one detail here, so an edited
 * email still says the right thing in every case.
 */
export const EDITABLE_MESSAGES = [
    "INVOICE_SENT",
    "INVOICE_REMINDER",
    "INVOICE_PAYMENT_RECEIVED",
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

export const MESSAGE_DETAILS: Record<EditableMessage, readonly EmailDetail[]> =
    {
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

const DEFAULTS: Record<EditableMessage, EmailDocument> = {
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
        if (kept?.type !== block.type) {
            return "This email has to keep its invoice details and button.";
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
