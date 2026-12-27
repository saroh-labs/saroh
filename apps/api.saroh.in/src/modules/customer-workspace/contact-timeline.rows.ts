import { dayWords, moneyWords, timeWords } from "../../common/words-format";
import type { PackPaidBy } from "../class-packs/pack-kind";
import { paidAlready } from "../class-packs/pack-kind";

/**
 * One customer page's timeline (DEC-316, FD-VG9-2A-Feed): the words of each
 * row, pure so they are tested rather than read off a page. The service
 * (`contact-timeline.service.ts`) reads; this says it.
 */

/** The chips over the feed, in the board's order. */
export const TIMELINE_KINDS = [
    "visits",
    "bookings",
    "memberships",
    "orders",
    "invoices",
    "notes",
] as const;
export type TimelineKind = (typeof TIMELINE_KINDS)[number];

/** How the result tag reads: words always, the tone only colours it. */
export type RowTone = "good" | "bad" | "due" | "plain";

export interface TimelineRow {
    id: string;
    at: string;
    kind: TimelineKind;
    title: string;
    /** Who or how, and the amount where the viewer reads money. */
    how: string;
    result: string | null;
    tone: RowTone;
    /** What the row opens. */
    ref: { type: RefType; id: string };
    /** A note this viewer wrote: they may edit or delete it. */
    mine?: boolean;
}

export type RefType =
    | "visit"
    | "booking"
    | "waitlist"
    | "subscription"
    | "pack"
    | "order"
    | "invoice"
    | "note";

/**
 * Ask for a page: everything before `before`, one month back. With the
 * `latest` row before it, the month that row is in: months with nothing in
 * them are passed over.
 */
export function windowOf(
    before: Date,
    latest?: Date | null,
): { from: Date; to: Date } {
    // The row itself is inside the page.
    const from = latest ? new Date(latest.getTime() + 1) : new Date(before);
    from.setUTCMonth(from.getUTCMonth() - 1);
    return { from, to: before };
}

/** Parse `?kinds=visits,orders`; unknown words are dropped, none is all. */
export function parseKinds(raw: string | undefined): TimelineKind[] {
    if (!raw) return [...TIMELINE_KINDS];
    const asked = new Set(raw.split(",").map((k) => k.trim()));
    const kinds = TIMELINE_KINDS.filter((k) => asked.has(k));
    return kinds.length > 0 ? kinds : [...TIMELINE_KINDS];
}

/** "₹1,500", or "amount hidden" for a role that doesn't read money. */
export function amountWords(
    amount: { toString(): string } | null,
    currency: string,
    seesMoney: boolean,
): string | null {
    if (!seesMoney) return "amount hidden";
    if (amount === null) return null;
    return moneyWords(amount, currency);
}

export function joinHow(...parts: (string | null | undefined | false)[]) {
    return parts.filter((p): p is string => Boolean(p)).join(" · ");
}

/** Who did something: a team member by name, else the person on the site. */
export function byWhom(actor: string | null, first: string): string {
    return actor ? `By ${actor}` : `By ${first} on the site`;
}

const VISIT_HOW: Record<string, string> = {
    QR: "Scanned the QR",
    KIOSK: "Scanned the tablet",
    MEMBER_CODE: "Showed their code",
};

export function visitRow(
    v: {
        id: string;
        at: Date;
        how: string;
        markedBy: string | null;
        booking: { service: string; startAt: Date } | null;
    },
    zone: string,
): TimelineRow {
    const how =
        VISIT_HOW[v.how] ??
        (v.markedBy ? `Checked in by ${v.markedBy}` : "Checked in by hand");
    return {
        id: `visit:${v.id}`,
        at: v.at.toISOString(),
        kind: "visits",
        title: v.booking
            ? `Checked in for ${v.booking.service} ${timeWords(v.booking.startAt, zone)}`
            : "Gym visit",
        how: joinHow(timeWords(v.at, zone), how),
        result: "Came",
        tone: "good",
        ref: { type: "visit", id: v.id },
    };
}

/** A past booking with no check-in: how it went, said once. */
export function bookingRow(
    b: {
        id: string;
        startAt: Date;
        service: string;
        staff: string | null;
        outcome: string | null;
        markedBy: string | null;
    },
    zone: string,
): TimelineRow {
    const time = timeWords(b.startAt, zone);
    const base = {
        id: `booking:${b.id}`,
        at: b.startAt.toISOString(),
        kind: "bookings" as const,
        ref: { type: "booking" as const, id: b.id },
    };
    if (b.outcome === "NO_SHOW") {
        return {
            ...base,
            title: `Didn't come to ${b.service}`,
            how: joinHow(time, b.markedBy ? `Marked by ${b.markedBy}` : null),
            result: "Didn't come",
            tone: "bad",
        };
    }
    if (b.outcome === "ATTENDED") {
        return {
            ...base,
            title: b.staff ? `${b.service} with ${b.staff}` : b.service,
            how: joinHow(time, b.markedBy ? `Marked by ${b.markedBy}` : null),
            result: "Came",
            tone: "good",
        };
    }
    // Not marked is never counted as a no-show (VG2-4): grey, in words.
    return {
        ...base,
        title: b.service,
        how: joinHow(time, "Booked · nobody marked it"),
        result: "Not marked",
        tone: "plain",
    };
}

/** A move or a cancel, from the booking's history (#121). */
export function bookingEventRow(
    e: {
        id: string;
        bookingId: string;
        type: string;
        at: Date;
        service: string;
        actor: string | null;
        fromStartAt: Date | null;
        toStartAt: Date | null;
        cancelledLate: boolean;
    },
    zone: string,
    first: string,
): TimelineRow | null {
    const day = (d: Date) => dayWords(d, zone, { weekday: true });
    const base = {
        id: `event:${e.id}`,
        at: e.at.toISOString(),
        kind: "bookings" as const,
        ref: { type: "booking" as const, id: e.bookingId },
    };
    if (e.type === "RESCHEDULED" && e.toStartAt) {
        return {
            ...base,
            title: `Moved ${e.service} to ${day(e.toStartAt)}`,
            how: joinHow(
                timeWords(e.at, zone),
                byWhom(e.actor, first),
                e.fromStartAt ? `was ${day(e.fromStartAt)}` : null,
            ),
            result: null,
            tone: "plain",
        };
    }
    if (e.type === "CANCELLED") {
        const slot = e.fromStartAt ?? e.toStartAt;
        return {
            ...base,
            title: slot
                ? `Cancelled ${e.service} on ${day(slot)}`
                : `Cancelled ${e.service}`,
            how: joinHow(timeWords(e.at, zone), byWhom(e.actor, first)),
            result: e.cancelledLate ? "Late cancel" : "Cancelled",
            tone: e.cancelledLate ? "bad" : "plain",
        };
    }
    return null;
}

const WAITLIST_RESULT: Record<string, [string, RowTone]> = {
    WAITING: ["Waitlist", "plain"],
    OFFERED: ["Place offered", "due"],
    ACCEPTED: ["Got a place", "good"],
    EXPIRED: ["Offer ran out", "plain"],
};

export function waitlistRow(
    w: {
        id: string;
        createdAt: Date;
        startAt: Date;
        service: string;
        status: string;
    },
    zone: string,
): TimelineRow {
    const [result, tone] = WAITLIST_RESULT[w.status] ?? ["Left", "plain"];
    return {
        id: `waitlist:${w.id}`,
        at: w.createdAt.toISOString(),
        kind: "bookings",
        title: `Joined the waitlist: ${w.service}`,
        how: `For ${dayWords(w.startAt, zone, { weekday: true })}, ${timeWords(w.startAt, zone)}`,
        result,
        tone,
        ref: { type: "waitlist", id: w.id },
    };
}

const SUB_EVENTS: Partial<
    Record<string, [(plan: string) => string, string, RowTone]>
> = {
    SUBSCRIBED: [(p) => `Joined ${p}`, "Active", "good"],
    PAUSED: [(p) => `Paused ${p}`, "Paused", "plain"],
    RESUMED: [(p) => `Resumed ${p}`, "Active", "good"],
    CANCELLED: [(p) => `Cancelled ${p}`, "Ended", "plain"],
    CANCEL_SCHEDULED: [(p) => `${p} set to end`, "Ending", "plain"],
    KEPT: [(p) => `Kept ${p}`, "Active", "good"],
    ENDED: [(p) => `${p} ended`, "Ended", "plain"],
    PLAN_CHANGED: [(p) => `Moved to ${p}`, "Active", "good"],
    RENEWED: [(p) => `${p} renewed`, "Renewed", "good"],
    CHARGED: [(p) => `${p} paid by autopay`, "Paid", "good"],
    RENEWAL_FAILED: [
        (p) => `${p} renewal didn't go through`,
        "Didn't go",
        "bad",
    ],
};

/** The membership events that have a row: the feed's oldest and newest reads. */
export const SUB_EVENT_KINDS = Object.keys(SUB_EVENTS);

const ACTOR_KIND: Record<string, string> = {
    JOB: "Automatically",
    OPERATOR: "By Saroh support",
};

/** A membership's own history; kinds a person wouldn't ask about are left out. */
export function subscriptionEventRow(
    e: {
        id: string;
        subscriptionId: string;
        kind: string;
        at: Date;
        plan: string;
        actorKind: string;
        actor: string | null;
        toPlan: string | null;
    },
    zone: string,
    first: string,
): TimelineRow | null {
    const words = SUB_EVENTS[e.kind];
    if (!words) return null;
    const [title, result, tone] = words;
    const who =
        e.actorKind === "CUSTOMER"
            ? `By ${first} on the site`
            : e.actorKind === "TEAM"
              ? e.actor
                  ? `By ${e.actor}`
                  : "By your team"
              : (ACTOR_KIND[e.actorKind] ?? null);
    return {
        id: `sub:${e.id}`,
        at: e.at.toISOString(),
        kind: "memberships",
        title: title(e.kind === "PLAN_CHANGED" && e.toPlan ? e.toPlan : e.plan),
        how: joinHow(timeWords(e.at, zone), who),
        result,
        tone,
        ref: { type: "subscription", id: e.subscriptionId },
    };
}

/**
 * Whether a pack was paid for: its invoice says, once it has one; else how
 * the desk said it was paid. Null: sold before that was kept.
 */
function packResult(
    paidBy: string | null,
    invoice: string | null,
): [string | null, RowTone] {
    if (invoice === "PAID") return ["Paid", "good"];
    if (invoice === "CREDITED" || invoice === "VOID") {
        return ["Cancelled", "plain"];
    }
    if (invoice) return ["Unpaid", "due"];
    if (paidAlready(paidBy as PackPaidBy | null)) return ["Paid", "good"];
    return paidBy ? ["Unpaid", "due"] : [null, "plain"];
}

export function packRow(
    p: {
        id: string;
        createdAt: Date;
        pack: string;
        credits: number;
        expiresAt: Date;
        price: { toString(): string };
        currency: string;
        by: string | null;
        paidBy: string | null;
        /** Its invoice's status; null with none. */
        invoice: string | null;
    },
    zone: string,
    seesMoney: boolean,
): TimelineRow {
    const [result, tone] = packResult(p.paidBy, p.invoice);
    return {
        id: `pack:${p.id}`,
        at: p.createdAt.toISOString(),
        kind: "memberships",
        title: `Bought ${p.pack}`,
        how: joinHow(
            timeWords(p.createdAt, zone),
            p.by ? `Sold by ${p.by}` : "On the site",
            `${p.credits} ${p.credits === 1 ? "class" : "classes"}`,
            amountWords(p.price, p.currency, seesMoney),
            `ends ${dayWords(p.expiresAt, zone)}`,
        ),
        result,
        tone,
        ref: { type: "pack", id: p.id },
    };
}

/** "2 protein bars and a shaker": up to three lines, then "and N more". */
export function itemsWords(
    lines: { name: string | null; quantity: number }[],
): string {
    const named = lines.flatMap((l) =>
        l.name ? [l.quantity > 1 ? `${l.quantity} × ${l.name}` : l.name] : [],
    );
    if (named.length === 0) return "items";
    if (named.length <= 3) {
        return named.length === 1
            ? named[0]
            : `${named.slice(0, -1).join(", ")} and ${named[named.length - 1]}`;
    }
    return `${named.slice(0, 3).join(", ")} and ${named.length - 3} more`;
}

function orderResult(o: {
    status: string;
    stage: string;
    paymentStatus: string;
}): [string, RowTone] {
    if (o.status === "CANCELLED") return ["Cancelled", "plain"];
    if (o.status === "REFUNDED" || o.paymentStatus === "REFUNDED") {
        return ["Refunded", "plain"];
    }
    if (o.paymentStatus === "PARTIALLY_REFUNDED") {
        return ["Part refunded", "plain"];
    }
    switch (o.stage) {
        case "DELIVERED":
            return ["Delivered", "good"];
        case "COLLECTED":
            return ["Collected", "good"];
        case "OUT_FOR_DELIVERY":
        case "HANDED_TO_COURIER":
        case "SENT":
            return ["Sent out", "plain"];
        case "READY":
            return ["Ready", "plain"];
    }
    return o.paymentStatus === "PAID" ? ["Paid", "good"] : ["Unpaid", "due"];
}

/** How a store customer came to be on this person (the link's reason). */
export function matchedWords(reason: string | null): string | null {
    if (reason === "PHONE") return "matched by phone number";
    if (reason === "EMAIL") return "matched by email";
    return null;
}

export function orderRow(
    o: {
        id: string;
        number: string;
        createdAt: Date;
        placedOnline: boolean;
        status: string;
        stage: string;
        paymentStatus: string;
        total: { toString(): string };
        currency: string;
        items: { name: string | null; quantity: number }[];
        linkReason: string | null;
    },
    zone: string,
    seesMoney: boolean,
): TimelineRow {
    const [result, tone] = orderResult(o);
    const items = itemsWords(o.items);
    return {
        id: `order:${o.id}`,
        at: o.createdAt.toISOString(),
        kind: "orders",
        title: o.placedOnline
            ? `Order #${o.number} · ${items}`
            : `Bought ${items}`,
        how: joinHow(
            timeWords(o.createdAt, zone),
            o.placedOnline ? "On the site" : "At the desk",
            amountWords(o.total, o.currency, seesMoney),
            matchedWords(o.linkReason),
        ),
        result,
        tone,
        ref: { type: "order", id: o.id },
    };
}

export function invoiceSentRow(
    i: {
        id: string;
        number: string | null;
        issuedAt: Date;
        dueAt: Date | null;
        what: string | null;
        total: { toString(): string };
        currency: string;
        status: string;
    },
    zone: string,
): TimelineRow {
    const name = i.number ? `Invoice ${i.number}` : "Invoice";
    return {
        id: `invoice:${i.id}`,
        at: i.issuedAt.toISOString(),
        kind: "invoices",
        title: joinHow(`${name} sent`, i.what),
        how: joinHow(
            timeWords(i.issuedAt, zone),
            moneyWords(i.total, i.currency),
            i.dueAt ? `due ${dayWords(i.dueAt, zone)}` : null,
        ),
        result:
            i.status === "VOID"
                ? "Void"
                : i.status === "CREDITED"
                  ? "Cancelled"
                  : "Sent",
        tone: "plain",
        ref: { type: "invoice", id: i.id },
    };
}

const METHOD: Record<string, string> = {
    CASH: "Cash",
    UPI: "UPI",
    CARD: "Card",
    BANK_TRANSFER: "Bank transfer",
    CHEQUE: "Cheque",
    ONLINE: "Online",
};

export function paymentRow(
    p: {
        id: string;
        invoiceId: string;
        number: string | null;
        receivedAt: Date;
        method: string;
        amountMinor: number;
        currency: string;
    },
    zone: string,
): TimelineRow {
    return {
        id: `payment:${p.id}`,
        at: p.receivedAt.toISOString(),
        kind: "invoices",
        title: p.number ? `Paid invoice ${p.number}` : "Paid an invoice",
        how: joinHow(
            timeWords(p.receivedAt, zone),
            METHOD[p.method] ?? null,
            moneyWords((p.amountMinor / 100).toFixed(2), p.currency),
        ),
        result: "Paid",
        tone: "good",
        ref: { type: "invoice", id: p.invoiceId },
    };
}

export function noteRow(
    n: {
        id: string;
        createdAt: Date;
        body: string;
        author: string | null;
        mine: boolean;
    },
    zone: string,
): TimelineRow {
    return {
        id: `note:${n.id}`,
        at: n.createdAt.toISOString(),
        kind: "notes",
        title: `“${n.body}”`,
        how: joinHow(
            timeWords(n.createdAt, zone),
            n.author ? `Note by ${n.author}` : "Team note",
        ),
        result: null,
        tone: "plain",
        ref: { type: "note", id: n.id },
        mine: n.mine,
    };
}

/** Newest first; a tie keeps a stable order by id. */
export function newestFirst(a: TimelineRow, b: TimelineRow): number {
    if (a.at !== b.at) return a.at < b.at ? 1 : -1;
    return a.id < b.id ? -1 : 1;
}

/** "2nd", "3rd": a place in line. */
export function ordinal(n: number): string {
    const tens = n % 100;
    if (tens >= 11 && tens <= 13) return `${n}th`;
    return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}
