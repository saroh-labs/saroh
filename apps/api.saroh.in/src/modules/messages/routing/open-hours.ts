import type { OpeningHours } from "../../bookings/availability";
import { openingIntervals } from "../../bookings/availability";
import { loadOpeningHours } from "../../bookings/opening-hours";
import { businessTimezone } from "../../bookings/staff-availability";

/**
 * Whether the business is open now, for the inbox (DEC-299, WA16): its
 * opening hours as Settings › Hours keeps them, or 9 am to 7 pm every day,
 * in its own zone, when it has none. A week with no open day is never open.
 * shortcut: one-off closures (holidays) are not read; read them here when a
 * business asks for its away message on a holiday.
 */
export type OpenState = { open: true } | { open: false; opensAt: Date | null };

type Db = Parameters<typeof loadOpeningHours>[0];

/** DEC-299: a business with no hours counts 9 am to 7 pm, every day. */
export const DEFAULT_OPEN_MINUTES = { start: 9 * 60, end: 19 * 60 } as const;

export async function openingOf(
    db: Db,
    organizationId: string,
): Promise<OpeningHours> {
    const saved = await loadOpeningHours(db, organizationId);
    if (saved) return saved;
    return {
        zone: await businessTimezone(db, organizationId),
        windows: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
            dayOfWeek,
            startMinute: DEFAULT_OPEN_MINUTES.start,
            endMinute: DEFAULT_OPEN_MINUTES.end,
        })),
    };
}

/** Open at `now`, or when it next opens within a week (null: never). */
export function openStateAt(opening: OpeningHours, now: Date): OpenState {
    const t = now.getTime();
    const weekOn = new Date(t + 8 * 24 * 60 * 60 * 1000);
    const windows = openingIntervals(opening, now, weekOn);
    if (
        windows.some((w) => w.startAt.getTime() <= t && w.endAt.getTime() > t)
    ) {
        return { open: true };
    }
    const later = windows
        .filter((w) => w.startAt.getTime() > t)
        .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
    return {
        open: false,
        opensAt: later.length > 0 ? later[0].startAt : null,
    };
}

export async function openState(
    db: Db,
    organizationId: string,
    now: Date,
): Promise<OpenState> {
    return openStateAt(await openingOf(db, organizationId), now);
}
