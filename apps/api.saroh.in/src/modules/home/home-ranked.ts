import type { prisma } from "@saroh/database";
import { DateTime } from "luxon";

import type { HomeNeedWhen, HomeRankedNeed } from "./home-cards-model";
import { kindOf, withoutMoney } from "./home-groups";
import type { HomeAction, HomeNeedKind, HomeTone } from "./home-model";
import { rowsOf } from "./home-needs";
import { HOME_NEED_KINDS } from "./home-today-first-model";

/**
 * Needs you ranked across kinds (DEC-310): one list where the groups
 * (`home-groups.ts`) keep kinds apart. Pure, but for the phones read.
 *
 * The order the owner asked for: late money first (overdue bills, money
 * owed back, refunds that failed), then people waiting (orders, bookings
 * held for payment, enquiries, and the rest of the money), then stock and
 * the rest, and advice last, flagged `notUrgent` for the client to fold.
 * Within each, the flat list's rank (late before blocked before due), then
 * the board's kind order, then source, then the source's own order.
 *
 * The rows are the groups' rows (`rowsOf`): the same id, words and inline
 * actions, with the amounts taken off for a viewer without `payment:read`
 * as the groups take them off (DEC-098).
 */

/** Kinds whose rows are money. */
const MONEY_KINDS = new Set<HomeNeedKind>(["BILLS", "PAYMENTS"]);
/** Kinds where a person is waiting on the business. */
const WAITING_KINDS = new Set<HomeNeedKind>([
    "ORDERS",
    "AWAITING_PAYMENT",
    "ENQUIRIES",
    "REQUESTS",
]);

/**
 * When a row is for, from its date in the business's zone: on or before
 * today (late, or waiting since then) is `today`, by Sunday is `week`
 * (the business's calendar week, DEC-033), after that `later`. A row with
 * no date is `today` when it is late or due, else `later`.
 */
export function whenOf(
    at: string | null,
    tone: HomeTone,
    now: Date,
    zone: string,
): HomeNeedWhen {
    if (!at) return tone === "info" ? "later" : "today";
    const today = DateTime.fromJSDate(now, { zone }).startOf("day");
    const day = DateTime.fromISO(at, { zone });
    if (day < today.plus({ days: 1 })) return "today";
    if (day < today.startOf("week").plus({ weeks: 1 })) return "week";
    return "later";
}

/**
 * An open order's `when` (owner, 20 Dec): today only when it was placed
 * today or is due today; an older one by when it was placed, this week's
 * under This week and anything before under Later, so a week of open
 * orders doesn't all read as today's.
 */
export function openOrderWhen(
    placedAt: string | null,
    tag: string | undefined,
    now: Date,
    zone: string,
): HomeNeedWhen {
    if (tag === "Due today" || !placedAt) return "today";
    const today = DateTime.fromJSDate(now, { zone }).startOf("day");
    const placed = DateTime.fromISO(placedAt, { zone });
    if (placed >= today) return "today";
    return placed >= today.startOf("week") ? "week" : "later";
}

function tierOf(kind: HomeNeedKind, rank: number, notUrgent: boolean) {
    if (notUrgent) return 3;
    if (MONEY_KINDS.has(kind) && rank === 1) return 0;
    if (WAITING_KINDS.has(kind) || MONEY_KINDS.has(kind)) return 1;
    return 2;
}

export function rankNeeds(
    actions: readonly HomeAction[],
    clock: { now: Date; zone: string },
    view: { money: boolean },
): HomeRankedNeed[] {
    const ranked = actions.flatMap((action) => {
        const notUrgent = action.severity === "SUGGESTION";
        const kind = kindOf(action) ?? "SETUP";
        const evidence = new Map(
            (action.evidence ?? []).map((ev) => [
                `${action.code}:${ev.id}`,
                ev,
            ]),
        );
        let last: HomeNeedWhen | null = null;
        return rowsOf(action, clock.zone).map((r) => {
            // "N more" stands for the rows past its source's last: theirs.
            const ev = evidence.get(r.need.id);
            const when: HomeNeedWhen =
                r.more && last
                    ? last
                    : action.code === "COMMERCE_OPEN_ORDERS"
                      ? openOrderWhen(
                            ev?.at ?? null,
                            ev?.tag,
                            clock.now,
                            clock.zone,
                        )
                      : whenOf(
                            ev?.at ?? null,
                            r.need.tone,
                            clock.now,
                            clock.zone,
                        );
            last = when;
            const need = view.money ? r.need : withoutMoney(r.need);
            return {
                row: {
                    ...need,
                    kind,
                    when,
                    notUrgent,
                    things: r.things,
                } satisfies HomeRankedNeed,
                tier: tierOf(kind, r.rank, notUrgent),
                rank: r.rank,
                kindAt: HOME_NEED_KINDS.indexOf(kind),
                source: r.source,
            };
        });
    });
    // Array.prototype.sort is stable: a source's rows keep their order.
    ranked.sort(
        (a, b) =>
            a.tier - b.tier ||
            a.rank - b.rank ||
            a.kindAt - b.kindAt ||
            a.source - b.source,
    );
    return ranked.map((r) => r.row);
}

type Db = typeof prisma;

/** The sources whose rows name one customer, by what their row id holds. */
const PHONE_SOURCES = {
    PAYMENTS_OVERDUE_INVOICES: "invoice",
    APPOINTMENTS_AWAITING_PAYMENT: "booking",
    APPOINTMENTS_BOOKING_REQUESTS: "booking",
    APPOINTMENTS_BOOKING_NOTES: "note",
    CRM_UNANSWERED_MESSAGES: "contact",
    COMMERCE_OPEN_ORDERS: "order",
    COMMERCE_UNCOLLECTED_ORDERS: "order",
} as const;

type PhoneSource = keyof typeof PHONE_SOURCES;

function filled(text: string | null | undefined): string | null {
    const t = text?.trim() ?? "";
    return t.length > 0 ? t : null;
}

/**
 * Each row's customer phone, for Call, by row id. The caller asks only for
 * a viewer who holds `contact:read`. Every read is this business's alone.
 */
export async function readPhones(
    db: Db,
    organizationId: string,
    rows: readonly HomeRankedNeed[],
): Promise<Map<string, string>> {
    const ids: Record<
        "invoice" | "booking" | "note" | "contact" | "order",
        string[]
    > = {
        invoice: [],
        booking: [],
        note: [],
        contact: [],
        order: [],
    };
    const wanted: { rowId: string; of: keyof typeof ids; id: string }[] = [];
    for (const row of rows) {
        const of = PHONE_SOURCES[row.code as PhoneSource] as
            (typeof PHONE_SOURCES)[PhoneSource] | undefined;
        const prefix = `${row.code}:`;
        if (!of || !row.id.startsWith(prefix)) continue;
        const id = row.id.slice(prefix.length);
        if (id === "more") continue;
        ids[of].push(id);
        wanted.push({ rowId: row.id, of, id });
    }
    if (wanted.length === 0) return new Map();
    const contact = { select: { phone: true } } as const;
    const none = Promise.resolve([]);
    const [invoices, bookings, notes, contacts, orders] = await Promise.all([
        ids.invoice.length
            ? db.invoice.findMany({
                  where: { organizationId, id: { in: ids.invoice } },
                  select: { id: true, contact },
              })
            : none,
        ids.booking.length
            ? db.booking.findMany({
                  where: { organizationId, id: { in: ids.booking } },
                  select: { id: true, bookerPhone: true, contact },
              })
            : none,
        ids.note.length
            ? db.contactAttention.findMany({
                  where: { organizationId, id: { in: ids.note } },
                  select: { id: true, contact },
              })
            : none,
        ids.contact.length
            ? db.contact.findMany({
                  where: { organizationId, id: { in: ids.contact } },
                  select: { id: true, phone: true },
              })
            : none,
        ids.order.length
            ? db.order.findMany({
                  where: { organizationId, id: { in: ids.order } },
                  select: {
                      id: true,
                      deliveryPhone: true,
                      walkInPhone: true,
                      customer: { select: { phone: true } },
                  },
              })
            : none,
    ]);
    const found = {
        invoice: new Map(invoices.map((r) => [r.id, r.contact?.phone])),
        booking: new Map(
            bookings.map((r) => [
                r.id,
                filled(r.contact?.phone) ?? r.bookerPhone,
            ]),
        ),
        note: new Map(notes.map((r) => [r.id, r.contact.phone])),
        contact: new Map(contacts.map((r) => [r.id, r.phone])),
        order: new Map(
            orders.map((r) => [
                r.id,
                filled(r.customer?.phone) ??
                    filled(r.deliveryPhone) ??
                    r.walkInPhone,
            ]),
        ),
    } as Record<keyof typeof ids, Map<string, string | null | undefined>>;
    const phones = new Map<string, string>();
    for (const w of wanted) {
        const phone = filled(found[w.of].get(w.id));
        if (phone) phones.set(w.rowId, phone);
    }
    return phones;
}
