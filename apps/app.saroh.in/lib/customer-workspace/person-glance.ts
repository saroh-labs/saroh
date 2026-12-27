/**
 * The phone's glance rows (FD-VG9-3A-Side, phone): the side panel's cards
 * as short rows under the strip — Next, the membership, each pack, Unpaid —
 * each opening its full card in a sheet. Pure: the screen passes the reads.
 */

import { formatDate, formatTime } from "@/lib/format/datetime";

import type { TimelineRow } from "./contact-timeline";
import type {
    CustomerDetail,
    DetailInvoice,
    DetailPack,
    DetailSubscription,
} from "./detail";
import { leftToPay } from "./view";

/** A membership's word and its tone, on the card and its row. */
export const SUB_WORD: Record<
    string,
    [string, "success" | "neutral" | "warning"]
> = {
    ACTIVE: ["Active", "success"],
    PAUSED: ["Paused", "neutral"],
    PAST_DUE: ["Payment due", "warning"],
    CANCELLED: ["Ended", "neutral"],
};

export function subWord(
    sub: DetailSubscription,
): [string, "success" | "neutral" | "warning"] {
    return sub.cancelAtPeriodEnd
        ? ["Ending", "warning"]
        : (SUB_WORD[sub.status] ?? [sub.status, "neutral"]);
}

/** What a coming booking still waits for ("waitlist"); null once booked. */
export function waitsFor(r: TimelineRow): string | null {
    return r.result && r.result !== "Booked" ? r.result.toLowerCase() : null;
}

export type GlanceKey = "next" | "sub" | "due" | `pack:${string}`;

export interface GlanceRow {
    key: GlanceKey;
    title: string;
    sub: string | null;
    /** "Due" on Unpaid. */
    badge?: string;
}

/**
 * The rows, in the board's order. `next` is their coming-up bookings
 * (waitlist places among them), or "loading" / "failed"; undefined where
 * bookings aren't read. `sub` is the card's membership, null for none.
 */
export function glanceRows(
    d: CustomerDetail,
    input: {
        next: TimelineRow[] | "loading" | "failed" | undefined;
        sub: DetailSubscription | null;
        packs: DetailPack[];
        due: DetailInvoice[];
    },
    now: Date,
): GlanceRow[] {
    const zone = d.timezone;
    const rows: GlanceRow[] = [];
    const { next } = input;
    if (next !== undefined) {
        if (next === "loading" || next === "failed") {
            rows.push({
                key: "next",
                title: "Coming up",
                sub: next === "failed" ? "Didn't load" : null,
            });
        } else {
            const waits = next.filter((r) => r.result === "Waitlist").length;
            const first =
                next.find((r) => r.result !== "Waitlist") ?? next.at(0);
            rows.push(
                first
                    ? {
                          key: "next",
                          title: `Next: ${formatDate(first.at, zone, {
                              now,
                              weekday: "short",
                          })}, ${formatTime(first.at, zone)}`,
                          sub: [
                              first.title,
                              waitsFor(first),
                              waits > 0 && first.result !== "Waitlist"
                                  ? `and ${waits} waitlist ${waits === 1 ? "place" : "places"}`
                                  : null,
                          ]
                              .filter(Boolean)
                              .join(" · "),
                      }
                    : { key: "next", title: "Nothing booked", sub: null },
            );
        }
    }
    if (d.subscriptions !== undefined) {
        const s = input.sub;
        if (s) {
            const end = formatDate(s.currentPeriodEnd, zone, { now });
            rows.push({
                key: "sub",
                title: `${s.plan.name} · ${subWord(s)[0]}`,
                sub:
                    s.status === "CANCELLED"
                        ? `Ended ${formatDate(s.cancelledAt ?? s.currentPeriodEnd, zone, { now })}`
                        : s.cancelAtPeriodEnd
                          ? `Last day ${end}`
                          : `${s.status === "PAUSED" ? "Paused · renews" : "Renews"} ${formatDate(s.nextChargeAt ?? s.currentPeriodEnd, zone, { now })}`,
            });
        } else if (d.subscriptions !== null) {
            rows.push({ key: "sub", title: "No membership", sub: null });
        }
    }
    for (const p of input.packs) {
        rows.push({
            key: `pack:${p.id}`,
            title: `${p.pack.name} · ${p.left} of ${p.credits} left`,
            sub: `Ends ${formatDate(p.expiresAt, zone, { now })}`,
        });
    }
    const v = input.due.at(0);
    const more = input.due.slice(1);
    if (v) {
        rows.push({
            key: "due",
            title: `Unpaid: ${v.number ?? "Invoice"}${more.length ? ` and ${more.length} more` : ""}`,
            sub: [
                leftToPay(v),
                v.dueAt ? `due ${formatDate(v.dueAt, zone, { now })}` : null,
            ]
                .filter(Boolean)
                .join(" · "),
            badge: "Due",
        });
    }
    return rows;
}
