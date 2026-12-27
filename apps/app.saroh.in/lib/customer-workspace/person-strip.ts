import type { VisitsOfContact } from "@/lib/check-in/types";
import { formatDate, formatTime } from "@/lib/format/datetime";

import type { CustomerDetail } from "./detail";
import { favourites, totals } from "./view";

/**
 * The three numbers under a person's header (DEC-316, FD-VG9-1A-Header),
 * picked from what the business does: a business that books gets Last came,
 * Visits in 30 days and Membership used; one that only sells gets Orders,
 * Spent and Usually buys; someone with nothing yet gets Joined, First
 * booking and Membership. A number that didn't load is a dash, never a zero.
 */
export interface StripTile {
    key: string;
    label: string;
    /** Null: it didn't load (a dash and one line under the strip). */
    value: string | null;
    sub: string | null;
}

export type VisitsRead = VisitsOfContact | "loading" | "failed" | null;

function membershipUsed(d: CustomerDetail): {
    value: string | null;
    sub: string | null;
} {
    const allowance = d.stats.classesLeft?.allowance;
    const zone = d.timezone;
    if (allowance) {
        return {
            value: `${allowance.left} of ${allowance.perMonth} left this month`,
            sub: `resets ${formatDate(allowance.resetsAt, zone)}`,
        };
    }
    const running = d.subscriptions?.rows.find(
        (s) => s.status === "ACTIVE" || s.status === "PAUSED",
    );
    if (running) {
        // Their classes couldn't be counted: a dash, never a guess.
        const failed = d.unavailable.some((u) => u.source === "membership");
        return {
            value:
                running.status === "PAUSED"
                    ? "Paused"
                    : failed
                      ? null
                      : running.unlimitedClasses
                        ? "Unlimited"
                        : "Active",
            sub: running.plan.name,
        };
    }
    const pack = d.packs?.rows.find((p) => p.standing === "ACTIVE");
    if (pack) {
        return {
            value: `${pack.left} of ${pack.credits} left`,
            sub: `${pack.pack.name} · ends ${formatDate(pack.expiresAt, zone)}`,
        };
    }
    return { value: "None", sub: null };
}

/** Nothing yet: no visits, no orders, no membership (audit 8). */
export function isNewPerson(d: CustomerDetail, visits: VisitsRead): boolean {
    const noVisits =
        typeof visits === "object" && visits !== null
            ? visits.total === 0
            : visits === null;
    return (
        noVisits &&
        (d.stats.orders ?? 0) === 0 &&
        (d.stats.bookings ?? 0) === 0 &&
        !(d.subscriptions?.rows.length ?? 0) &&
        !(d.packs?.rows.length ?? 0)
    );
}

export function stripFor(
    d: CustomerDetail,
    visits: VisitsRead,
    now: Date,
): StripTile[] {
    const zone = d.timezone;
    if (isNewPerson(d, visits) && visits !== "loading") {
        const next = d.bookings?.upcoming[0];
        return [
            {
                key: "joined",
                label: "Joined",
                value: formatDate(d.contact.createdAt, zone, { now }),
                sub: null,
            },
            {
                key: "first",
                label: "First booking",
                value: next
                    ? formatDate(next.startAt, zone, { now })
                    : "None yet",
                sub: next ? next.service.name : null,
            },
            {
                key: "membership",
                label: "Membership",
                value: "None",
                sub: null,
            },
        ];
    }
    // Both, with a member: the gym numbers; orders stay in the timeline.
    if (d.bookings !== undefined) {
        const v = typeof visits === "object" ? visits : null;
        const last = v?.lines.find((l) => l.state === "came");
        const used = membershipUsed(d);
        return [
            {
                key: "last",
                label: "Last came",
                value: v
                    ? v.lastCameAt
                        ? `${formatDate(v.lastCameAt, zone, { now })} ${formatTime(v.lastCameAt, zone)}`
                        : "Not yet"
                    : null,
                sub: last?.name ?? null,
            },
            {
                key: "visits",
                label: "Visits, 30 days",
                value: v ? String(v.last30) : null,
                sub: v?.firstAt
                    ? `${v.total} since ${formatDate(v.firstAt, zone, { now })}`
                    : null,
            },
            {
                key: "used",
                label: "Membership used",
                value: d.subscriptions === null ? null : used.value,
                sub: used.sub,
            },
        ];
    }
    const orders = d.orders?.rows ?? null;
    const lastOrder = orders
        ?.map((o) => o.placedAt)
        .sort()
        .at(-1);
    const fav = orders ? favourites(orders) : null;
    return [
        {
            key: "orders",
            label: "Orders",
            value:
                d.stats.orders === undefined || d.stats.orders === null
                    ? null
                    : String(d.stats.orders),
            sub: lastOrder
                ? `last on ${formatDate(lastOrder, zone, { now })}`
                : null,
        },
        {
            key: "spent",
            label: "Spent",
            value: d.stats.spent
                ? totals(d.stats.spent)
                : d.money
                  ? null
                  : "Hidden",
            sub: null,
        },
        {
            key: "buys",
            label: "Usually buys",
            value:
                fav === null
                    ? null
                    : fav.length
                      ? fav
                            .map((f) => f.name)
                            .slice(0, 2)
                            .join(" and ")
                      : "Nothing yet",
            sub: null,
        },
    ];
}

/** "Visits didn't load." under the strip, for the tiles that are dashes. */
export function stripMissing(tiles: StripTile[]): string | null {
    const gone = tiles.filter((t) => t.value === null).map((t) => t.label);
    if (gone.length === 0) return null;
    return `${gone.join(" and ")} didn't load.`;
}
