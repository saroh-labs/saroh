import { moneyWordsMinor } from "../../../common/words-format";
import { EMAIL_GROUPS } from "../../communications/customer-emails/kinds";
import type { NoticeTemplate } from "../../communications/transactional";
import type { BookingReminderVars } from "../../site-accounts/notices/booking-reminder";
import { freeUntilWords } from "../../site-accounts/notices/booking-reminder";
import { noticeWhen } from "../../site-accounts/notices/notice";

/**
 * Automatic messages on WhatsApp (WA5, U7): which Emails rows can also go
 * on WhatsApp, the notice details a template's blanks can be filled with,
 * and how a chosen template's blanks become Meta's send `components`.
 */

/** A notice detail a template blank can take, as the merchant reads it. */
export const DETAILS = {
    first_name: { label: "Customer's first name", example: "Asha" },
    business_name: { label: "Your business name", example: "Sample Studio" },
    booking_time: { label: "Booking time", example: "Tue 6 Oct at 11:00 am" },
    order_number: { label: "Order or invoice number", example: "ORD-1019" },
    amount: { label: "Amount", example: "1,200.00" },
    summary: {
        label: "What happened, in a sentence",
        example: "Your booking is confirmed.",
    },
    link: {
        label: "Link to it on your site",
        example: "https://example.com/account",
    },
    class_name: {
        label: "Class or session, with the coach",
        example: "Morning strength class with Coach Vikram",
    },
    free_cancel_until: {
        label: "Free to move or cancel until",
        example: "6:30 pm today",
    },
    due_date: { label: "Due or renewal date", example: "Tue 6 Oct" },
} as const;

export type DetailKey = keyof typeof DETAILS;

export const isDetailKey = (v: unknown): v is DetailKey =>
    typeof v === "string" && v in DETAILS;

const BASE: DetailKey[] = ["first_name", "business_name", "summary", "link"];

/**
 * The Emails rows that can also go on WhatsApp, each with the details its
 * notices carry. Only rows sent through `customer.notify` to a contact are
 * here: the sign-in code, renewal and overdue invoices go another way, and a
 * back-in-stock watch has no contact.
 */
export const ROW_DETAILS: Readonly<Record<string, readonly DetailKey[]>> = {
    BOOKING: [...BASE, "booking_time"],
    // Reminders (DEC-314): the class and the free-cancel time for the
    // Class tomorrow and Class in 2 hours templates.
    REMINDER_DAY_BEFORE: [
        ...BASE,
        "booking_time",
        "class_name",
        "free_cancel_until",
    ],
    REMINDER_SOON: [...BASE, "booking_time", "class_name"],
    COURSE: BASE,
    PACK_CREDITS: BASE,
    ORDER_STEPS: [...BASE, "order_number"],
    ORDER_DELIVERY: [...BASE, "order_number"],
    INVOICE: [...BASE, "amount"],
    // Fee due and fee overdue (DEC-314): sent beside the renewal invoice
    // and the overdue reminder (`invoices/invoice-send.service.ts`).
    RENEWAL_INVOICE: [
        "first_name",
        "business_name",
        "link",
        "amount",
        "due_date",
        "order_number",
    ],
    OVERDUE_REMINDERS: [
        "first_name",
        "business_name",
        "link",
        "amount",
        "due_date",
        "order_number",
    ],
    AUTOPAY_FAILED: [...BASE, "amount"],
    REFUND: [...BASE, "amount"],
    MEMBERSHIP: BASE,
    TEAM_REPLY: BASE,
    ENQUIRY_REPLY: BASE,
};

/** The WhatsApp row a notice kind belongs to: the first Emails row holding it. */
export function rowOfNotice(kind: NoticeTemplate): string | null {
    for (const g of EMAIL_GROUPS) {
        for (const r of g.rows) {
            if (
                r.key in ROW_DETAILS &&
                r.messages.some((m) => m.key === kind)
            ) {
                return r.key;
            }
        }
    }
    return null;
}

/** A blank: where it sits ("header" or "body") and its name ("1", "first_name"). */
export interface Slot {
    part: "header" | "body";
    name: string;
}

export const slotKey = (s: Slot) => `${s.part}.${s.name}`;

const VAR = /\{\{\s*([^{}]*?)\s*\}\}/g;

function varsOf(text: unknown): string[] {
    if (typeof text !== "string") return [];
    const names = [...new Set([...text.matchAll(VAR)].map((m) => m[1]))];
    // Positional blanks go in their number's order.
    return names.every((n) => /^\d+$/.test(n))
        ? names.sort((a, b) => Number(a) - Number(b))
        : names;
}

/**
 * A template's blanks, or null when Saroh can't fill it from a notice: a
 * picture, video or file header, or a button whose address has a blank.
 */
export function templateSlots(components: unknown): Slot[] | null {
    if (!Array.isArray(components)) return null;
    const slots: Slot[] = [];
    const word = (v: unknown, or: string) =>
        (typeof v === "string" ? v : or).toUpperCase();
    for (const c of components as (Record<string, unknown> | null)[]) {
        if (!c) return null;
        const type = word(c.type, "");
        if (type === "HEADER") {
            const format = word(c.format, "TEXT");
            if (format !== "TEXT") return null;
            for (const name of varsOf(c.text))
                slots.push({ part: "header", name });
        } else if (type === "BODY") {
            for (const name of varsOf(c.text))
                slots.push({ part: "body", name });
        } else if (type === "BUTTONS" && Array.isArray(c.buttons)) {
            for (const b of c.buttons as (Record<string, unknown> | null)[]) {
                if (b && varsOf(b.url).length > 0) return null;
            }
        }
    }
    return slots;
}

/** Fill name-alike blanks on their own ("{{first_name}}" takes the first name). */
export function defaultMap(
    slots: Slot[],
    allowed: readonly DetailKey[],
): Record<string, DetailKey> {
    const map: Record<string, DetailKey> = {};
    for (const s of slots) {
        if ((allowed as readonly string[]).includes(s.name)) {
            map[slotKey(s)] = s.name as DetailKey;
        }
    }
    return map;
}

/** One notice's details, read from what the notice already holds. */
export function noticeDetails(
    n: {
        names: { business: string; firstName: string | null };
        sentence: string;
        vars: unknown;
    },
    link: string | null,
): Partial<Record<DetailKey, string>> {
    // Each notice keeps its own values one level in ({ kind, booking: {…} }).
    const inner = Object.values(n.vars as Record<string, unknown>).find(
        (v): v is Record<string, unknown> =>
            typeof v === "object" && v !== null && !(v instanceof Date),
    );
    const d: Partial<Record<DetailKey, string>> = {
        business_name: n.names.business || undefined,
        summary: n.sentence || undefined,
        ...(n.names.firstName ? { first_name: n.names.firstName } : {}),
        ...(link ? { link } : {}),
    };
    if (inner) {
        if (
            inner.startAt instanceof Date &&
            typeof inner.timeZone === "string"
        ) {
            d.booking_time = noticeWhen(inner.startAt, inner.timeZone);
        }
        if (typeof inner.service === "string") {
            d.class_name =
                typeof inner.staff === "string" && inner.staff
                    ? `${inner.service} with ${inner.staff}`
                    : inner.service;
        }
        if (
            inner.freeUntil instanceof Date &&
            inner.sentAt instanceof Date &&
            typeof inner.timeZone === "string"
        ) {
            d.free_cancel_until =
                freeUntilWords(inner as unknown as BookingReminderVars) ??
                undefined;
        }
        if (typeof inner.dueOn === "string") d.due_date = inner.dueOn;
        if (typeof inner.number === "string") d.order_number = inner.number;
        if (typeof inner.amount === "string") d.amount = inner.amount;
        else if (
            typeof inner.amountCents === "number" &&
            typeof inner.currency === "string"
        ) {
            d.amount = moneyWordsMinor(inner.amountCents, inner.currency);
        }
    }
    return d;
}

/**
 * Meta's send components for a template's blanks, or the first blank with
 * nothing to fill it. Meta refuses new lines, tabs and long runs of spaces
 * in a blank, so each value is one line.
 */
export function sendComponents(
    slots: Slot[],
    map: Record<string, string>,
    details: Partial<Record<DetailKey, string>>,
): { components: Record<string, unknown>[] } | { missing: string } {
    const parts: Record<"header" | "body", Record<string, unknown>[]> = {
        header: [],
        body: [],
    };
    for (const s of slots) {
        const key = map[slotKey(s)];
        const value = isDetailKey(key)
            ? details[key]?.replace(/\s+/g, " ").trim()
            : "";
        if (!value) return { missing: slotKey(s) };
        parts[s.part].push({
            type: "text",
            text: value.slice(0, 1000),
            ...(/^\d+$/.test(s.name) ? {} : { parameter_name: s.name }),
        });
    }
    return {
        components: (["header", "body"] as const)
            .filter((p) => parts[p].length > 0)
            .map((p) => ({ type: p, parameters: parts[p] })),
    };
}
