import { BadRequestException } from "@nestjs/common";
import { resolveVariant } from "@saroh/block-contract";
import type { BatchSettings, Prisma } from "@saroh/database";
import { DateTime } from "luxon";

/*
 * A business's batch settings (DEC-312, DEC-315) and the pure rules the
 * batch job, the site and the app share. No `BatchSettings` row is the
 * Recommended setup, so a business that never opens the screen gets the
 * designs as drawn. A batch may give itself its own places left, picking
 * days and approval; everything else is the business's.
 */

export const PLACES_LEFT = ["ALWAYS", "FEW", "NEVER"] as const;
export const PACKS = ["NEXT", "SINGLES"] as const;
export const SKIP_HOURS = [2, 6, 12, 24] as const;
export const AHEAD_WEEKS = [2, 4] as const;
/** When a place frees up: hold it for the next person (OFFER) or add them (AUTO). */
export const FREED_PLACE = ["OFFER", "AUTO"] as const;
/** A batch's own short line on the site's cards: two lines of a card. */
export const BATCH_DESCRIPTION_MAX = 140;

/**
 * A batch's description as kept: trimmed, blank is none. `undefined`: longer
 * than a card holds, which the caller refuses.
 */
export function batchDescription(
    value: string | null | undefined,
): string | null | undefined {
    const said = (value ?? "").trim();
    if (said.length > BATCH_DESCRIPTION_MAX) return undefined;
    return said === "" ? null : said;
}

/** How long a freed place is held for the person it is offered to. */
export const OFFER_HOLD_HOURS = 12;

export type PlacesLeft = (typeof PLACES_LEFT)[number];
export type FreedPlace = (typeof FREED_PLACE)[number];

export interface BatchRules {
    placesLeft: PlacesLeft;
    dropInPrice: boolean;
    pickDays: boolean;
    approval: boolean;
    packs: (typeof PACKS)[number];
    singlesFill: boolean;
    skipHours: number;
    aheadWeeks: number;
    freedPlace: FreedPlace;
}

/** The boards' Recommended picks (FD-VG6-4-Settings). */
export const RECOMMENDED: BatchRules = {
    placesLeft: "ALWAYS",
    dropInPrice: true,
    pickDays: true,
    approval: false,
    packs: "NEXT",
    singlesFill: true,
    skipHours: 12,
    aheadWeeks: 2,
    freedPlace: "OFFER",
};

/** "5 or fewer" (FEW): places left show from this many down. */
export const FEW_PLACES = 5;

type Db = Pick<Prisma.TransactionClient, "batchSettings">;

function oneOf<T extends string | number>(list: readonly T[], v: unknown): T {
    return (list as readonly unknown[]).includes(v) ? (v as T) : list[0];
}

export function rulesOf(row: BatchSettings | null): BatchRules {
    if (!row) return RECOMMENDED;
    return {
        placesLeft: oneOf(PLACES_LEFT, row.placesLeft),
        dropInPrice: row.dropInPrice,
        pickDays: row.pickDays,
        approval: row.approval,
        packs: oneOf(PACKS, row.packs),
        singlesFill: row.singlesFill,
        skipHours: (SKIP_HOURS as readonly number[]).includes(row.skipHours)
            ? row.skipHours
            : RECOMMENDED.skipHours,
        aheadWeeks: (AHEAD_WEEKS as readonly number[]).includes(row.aheadWeeks)
            ? row.aheadWeeks
            : RECOMMENDED.aheadWeeks,
        freedPlace: oneOf(FREED_PLACE, row.freedPlace),
    };
}

export async function loadBatchRules(
    db: Db,
    organizationId: string,
): Promise<BatchRules> {
    return rulesOf(
        await db.batchSettings.findUnique({ where: { organizationId } }),
    );
}

/** A change, checked field by field; anything else is refused. */
export function checkedChange(
    change: Partial<BatchRules>,
): Partial<BatchRules> {
    const bad = (field: string): never => {
        throw new BadRequestException({
            message: "That isn't one of the choices.",
            field,
        });
    };
    const out: Partial<BatchRules> = {};
    if (change.placesLeft !== undefined) {
        if (!PLACES_LEFT.includes(change.placesLeft)) bad("placesLeft");
        out.placesLeft = change.placesLeft;
    }
    if (change.packs !== undefined) {
        if (!PACKS.includes(change.packs)) bad("packs");
        out.packs = change.packs;
    }
    if (change.skipHours !== undefined) {
        if (!(SKIP_HOURS as readonly number[]).includes(change.skipHours)) {
            bad("skipHours");
        }
        out.skipHours = change.skipHours;
    }
    if (change.aheadWeeks !== undefined) {
        if (!(AHEAD_WEEKS as readonly number[]).includes(change.aheadWeeks)) {
            bad("aheadWeeks");
        }
        out.aheadWeeks = change.aheadWeeks;
    }
    if (change.freedPlace !== undefined) {
        if (!FREED_PLACE.includes(change.freedPlace)) bad("freedPlace");
        out.freedPlace = change.freedPlace;
    }
    for (const key of [
        "dropInPrice",
        "pickDays",
        "approval",
        "singlesFill",
    ] as const) {
        if (change[key] !== undefined) out[key] = change[key] === true;
    }
    return out;
}

/** What a batch may set for itself; null keeps the business's. */
export interface BatchOwn {
    placesLeft: string | null;
    pickDays: boolean | null;
    approval: boolean | null;
    freedPlace: string | null;
}

export function batchRules(rules: BatchRules, own: BatchOwn): BatchRules {
    return {
        ...rules,
        placesLeft:
            own.placesLeft === null
                ? rules.placesLeft
                : oneOf(PLACES_LEFT, own.placesLeft),
        pickDays: own.pickDays ?? rules.pickDays,
        approval: own.approval ?? rules.approval,
        freedPlace:
            own.freedPlace === null
                ? rules.freedPlace
                : oneOf(FREED_PLACE, own.freedPlace),
    };
}

/**
 * The places left a visitor is told: the number, or null when the
 * business keeps it quiet. Full (0) is always said, so the waitlist shows.
 */
export function placesShown(left: number, rule: PlacesLeft): number | null {
    if (left <= 0) return 0;
    if (rule === "NEVER") return null;
    if (rule === "FEW" && left > FEW_PLACES) return null;
    return left;
}

/** Luxon's weekday (1 Monday … 7 Sunday) as the rules' (0 Sunday … 6). */
export function dayOf(d: DateTime): number {
    return d.weekday % 7;
}

/**
 * The class starts an enrollment holds from `from` to `until`: its days, at
 * the batch's minute, from the day it starts, and not after it was left.
 */
export function enrollmentStarts(input: {
    days: readonly number[];
    startMinute: number;
    zone: string;
    startsOn: string;
    from: Date;
    until: Date;
    keepUntil?: Date | null;
}): Date[] {
    const first = DateTime.fromISO(input.startsOn, { zone: input.zone });
    let day = DateTime.max(
        first,
        DateTime.fromJSDate(input.from, { zone: input.zone }).startOf("day"),
    );
    const out: Date[] = [];
    const end = input.keepUntil
        ? Math.min(input.until.getTime(), input.keepUntil.getTime())
        : input.until.getTime();
    while (day.toMillis() < end) {
        if (input.days.includes(dayOf(day))) {
            const at = day.plus({ minutes: input.startMinute }).toJSDate();
            if (at > input.from && at.getTime() <= end) out.push(at);
        }
        day = day.plus({ days: 1 });
    }
    return out;
}

/** About how many classes a month some weekdays come to (52 weeks / 12). */
export function classesAMonth(days: number): number {
    return Math.round((days * 52) / 12);
}

/** Today's week's Sunday, end of day: a member who leaves keeps this week. */
export function endOfWeek(now: Date, zone: string): Date {
    return DateTime.fromJSDate(now, { zone }).endOf("week").toJSDate();
}

/** The batch's next class start from now, in its class's zone. */
export function nextStart(
    b: {
        startMinute: number;
        service: { timezone: string };
        rules: { dayOfWeek: number }[];
    },
    now: Date,
): Date | null {
    const days = new Set(b.rules.map((r) => r.dayOfWeek));
    if (days.size === 0) return null;
    let day = DateTime.fromJSDate(now, { zone: b.service.timezone }).startOf(
        "day",
    );
    for (let i = 0; i < 8; i += 1) {
        const at = day.plus({ minutes: b.startMinute });
        if (days.has(dayOf(day)) && at.toJSDate() > now) return at.toJSDate();
        day = day.plus({ days: 1 });
    }
    return null;
}

/** The path of a published site's page of batches, or null when none has one. */
export function batchesPath(snapshot: unknown): string | null {
    const pages =
        (
            snapshot as {
                pages?: {
                    path: string;
                    isHome?: boolean;
                    sections?: { type: string; content: unknown }[];
                }[];
            } | null
        )?.pages ?? [];
    const page = pages.find((p) =>
        p.sections?.some(
            (s) =>
                s.type === "timetable" &&
                resolveVariant("timetable", s.content) === "batches",
        ),
    );
    if (!page) return null;
    if (page.isHome) return "/";
    return page.path.startsWith("/") ? page.path : `/${page.path}`;
}
