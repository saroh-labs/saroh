/**
 * One customer page's header words and filter chips (DEC-316,
 * FD-VG9-1A-Header, FD-VG9-2A-Feed). Pure: the screen passes the read in.
 *
 * The old tab row is gone. Every list it reached stays reachable: a kind
 * the timeline holds is a chip that filters the one feed, with its full
 * list a "See all" sheet away; Leads, Enquiries, Courses and Reviews are
 * chips that show their own list in the feed's place; Messages opens in a
 * side sheet from the Message action. Old `?tab=` links land on the
 * matching chip or sheet.
 */

import { formatMonth } from "@/lib/format/datetime";

import type { TimelineKind } from "./contact-timeline";
import { KIND_LABELS, TIMELINE_KINDS } from "./contact-timeline";
import type { CustomerDetail } from "./detail";
import type { Tab, TabKey, Tag } from "./view";
import { tagFor } from "./view";

/** The chips whose list is their own, not the feed's. */
export const PANEL_CHIPS = ["lead", "enq", "crs", "rev"] as const;
export type PanelChip = (typeof PANEL_CHIPS)[number];
export type ChipKey = "all" | TimelineKind | PanelChip;

/** The chips that say how many (FD-VG9-2A-Feed: Visits 64; a shop's Orders 6). */
const COUNTED = new Set<TimelineKind>(["visits", "orders"]);

/** The old tabs whose full list opens in a sheet over the page. */
export type SheetKey = Extract<
    TabKey,
    "ord" | "bk" | "pk" | "sub" | "inv" | "notes" | "msg"
>;

/** Which chip each old sheet-list belongs under. */
const SHEET_CHIP: Record<SheetKey, ChipKey> = {
    ord: "orders",
    bk: "bookings",
    pk: "memberships",
    sub: "memberships",
    inv: "invoices",
    notes: "notes",
    msg: "all",
};

/** A chip's "See all" sheets: the full lists behind a filtered feed. */
export const SEE_ALL: Partial<Record<TimelineKind, SheetKey[]>> = {
    bookings: ["bk"],
    memberships: ["sub", "pk"],
    orders: ["ord"],
    invoices: ["inv"],
    notes: ["notes"],
};

const isPanel = (v: string): v is PanelChip =>
    (PANEL_CHIPS as readonly string[]).includes(v);
const isKind = (v: string): v is TimelineKind =>
    (TIMELINE_KINDS as readonly string[]).includes(v);

/**
 * Where `?tab=` lands: an old list tab opens its sheet over the chip it
 * belongs to (`?tab=inv` from an invoice link opens their invoices); a
 * panel chip or a feed kind is that chip; anything else, All. A tab this
 * viewer doesn't have opens nothing.
 */
export function fromTabQuery(
    value: string | undefined,
    tabs: readonly Tab[],
): { chip: ChipKey; sheet: SheetKey | null } {
    if (!value) return { chip: "all", sheet: null };
    const has = tabs.some((t) => t.key === value);
    if (value in SHEET_CHIP) {
        const key = value as SheetKey;
        return has
            ? { chip: SHEET_CHIP[key], sheet: key }
            : { chip: "all", sheet: null };
    }
    if (isPanel(value)) return { chip: has ? value : "all", sheet: null };
    if (isKind(value)) return { chip: value, sheet: null };
    return { chip: "all", sheet: null };
}

export interface Chip {
    key: ChipKey;
    label: string;
    count: number | null;
}

/**
 * The chips: All, then each kind she has in the feed (with how many), then
 * Leads, Enquiries, Courses and Reviews where this viewer has them and
 * they aren't known to be empty. The chosen chip always shows.
 */
export function chipsFor(
    kinds: readonly { kind: TimelineKind; count: number }[] | null,
    tabs: readonly Tab[],
    chosen: ChipKey,
): Chip[] {
    const out: Chip[] = [{ key: "all", label: "All", count: null }];
    // Counts not read (yet, or they failed): the kinds her old tabs had,
    // so no list is out of reach.
    const had = new Set(
        tabs.flatMap((t) =>
            t.key in SHEET_CHIP ? [SHEET_CHIP[t.key as SheetKey]] : [],
        ),
    );
    for (const kind of TIMELINE_KINDS) {
        const n = kinds
            ? (kinds.find((k) => k.kind === kind)?.count ?? 0)
            : null;
        if ((n === null ? had.has(kind) : n > 0) || kind === chosen) {
            out.push({
                key: kind,
                label: KIND_LABELS[kind],
                // A count only where the board draws one (Visits 64, Orders 6).
                count: n !== 0 && COUNTED.has(kind) ? n : null,
            });
        }
    }
    for (const key of PANEL_CHIPS) {
        const tab = tabs.find((t) => t.key === key);
        if (tab && (tab.count !== 0 || key === chosen)) {
            out.push({
                key,
                label: tab.label,
                count: null,
            });
        }
    }
    return out;
}

const INTERVAL_WORD: Record<string, string> = {
    WEEK: "Weekly",
    MONTH: "Monthly",
    QUARTER: "Quarterly",
    YEAR: "Yearly",
};

/** When they started with the business: their first booking, pack, plan or order. */
function firstSeen(d: CustomerDetail): string {
    const dates = [
        ...(d.bookings
            ? [...d.bookings.past, ...d.bookings.upcoming].map((b) => b.startAt)
            : []),
        ...(d.packs?.rows.map((p) => p.boughtAt) ?? []),
        ...(d.subscriptions?.rows.map((s) => s.currentPeriodStart) ?? []),
        ...(d.orders?.rows.map((o) => o.placedAt) ?? []),
    ].sort();
    return dates[0] ?? d.contact.createdAt;
}

/**
 * The badges by the name (FD-VG9-1A-Header): the word for who they are
 * ("Member · Monthly", "Returning", "New"), "Paused" while their
 * membership is, and "Since May".
 */
export function headerBadges(d: CustomerDetail, now: Date): Tag[] {
    const out: Tag[] = [];
    const tag = tagFor(d);
    const sub = d.subscriptions?.rows.find((s) => s.status !== "CANCELLED");
    if (tag) {
        const every = sub ? INTERVAL_WORD[sub.interval] : undefined;
        out.push(
            tag.label === "Member" && every
                ? { ...tag, label: `Member · ${every}` }
                : tag,
        );
    }
    if (sub?.status === "PAUSED") out.push({ label: "Paused", tone: "off" });
    out.push({
        label: `Since ${formatMonth(firstSeen(d), d.timezone, {
            now,
            year: "auto",
            month: "short",
        })}`,
        tone: "off",
    });
    return out;
}
