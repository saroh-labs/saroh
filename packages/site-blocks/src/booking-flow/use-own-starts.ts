"use client";

import { useEffect, useMemo, useState } from "react";

import type { OwnStartsFor } from "./api";
import type { BookingDays, OwnStart } from "./model";
import { dateIn, timeIn } from "./model";

/** What a time of their own says on its button (KTD-9). */
export const OWN_START_WORDS: Record<OwnStart["state"], string> = {
    CONFIRMED: "You're booked",
    HELD: "Held for you",
};

const DAY_MS = 86_400_000;

/** The instant a `YYYY-MM-DD` starts in the zone. */
export function zoneMidnight(date: string, zone: string): number {
    const guess = Date.parse(`${date}T00:00:00Z`);
    const iso = new Date(guess).toISOString();
    // The zone's wall clock at the guess, read as UTC, is the guess plus
    // the zone's offset.
    const wall = Date.parse(`${dateIn(iso, zone)}T${timeIn(iso, zone)}:00Z`);
    return guess - (wall - guess);
}

/**
 * The signed-in customer's own times for the service on show (KTD-9): asked
 * of the site's server once someone is signed in and the days are read, over
 * the days on show (never past the API's two weeks), and again when any of
 * that changes. Signed out there is no read. A read that fails, or is
 * turned away as too many (429), gives none: the flow carries on, and
 * booking the same time again still meets the API's refusal.
 */
export function useOwnStarts(
    api: OwnStartsFor | undefined,
    who: string | null,
    serviceId: string | null,
    days: BookingDays | null,
): OwnStart[] {
    const first = days?.days.at(0)?.date ?? null;
    const last = days?.days.at(-1)?.date ?? null;
    const zone = days?.timezone ?? null;
    const from =
        first && zone
            ? new Date(zoneMidnight(first, zone)).toISOString()
            : null;
    const to =
        last && zone
            ? new Date(zoneMidnight(last, zone) + DAY_MS).toISOString()
            : null;
    const key =
        api && who && serviceId && from && to
            ? `${who}|${serviceId}|${from}|${to}`
            : null;
    const [read, setRead] = useState<{ key: string; own: OwnStart[] } | null>(
        null,
    );

    useEffect(() => {
        if (!key || !api || !serviceId || !from || !to) return;
        let live = true;
        void api({ serviceId, from, to })
            .catch(() => null)
            .then((result) => {
                if (live)
                    setRead({
                        key,
                        own: result?.ok ? result.value.starts : [],
                    });
            });
        return () => {
            live = false;
        };
    }, [api, key, serviceId, from, to]);

    return useMemo(() => (read?.key === key ? read.own : []), [read, key]);
}
