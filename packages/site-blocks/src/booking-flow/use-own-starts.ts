"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import type { OwnStartsFor } from "./api";
import type { BookingDays, OwnStart } from "./model";

/** What a time of their own says on its button (KTD-9). */
export const OWN_START_WORDS: Record<OwnStart["state"], string> = {
    CONFIRMED: "You're booked",
    HELD: "Held for you",
};

/**
 * The signed-in customer's own times for the service on show (KTD-9): asked
 * of the site's server once someone is signed in and the days are read, over
 * exactly the starts on show (never past the API's two weeks), and again
 * when any of that changes. Signed out there is no read. A read that fails,
 * or is turned away as too many (429), marks nothing: the flow carries on,
 * and booking the same time again still meets the API's refusal.
 */
export function useOwnStarts(
    api: OwnStartsFor | undefined,
    who: string | null,
    serviceId: string | null,
    days: BookingDays | null,
): (startAt: string) => OwnStart["state"] | undefined {
    const at = (days?.days ?? []).flatMap((d) =>
        d.starts.map((s) => Date.parse(s.startAt)),
    );
    const from = at.length ? new Date(Math.min(...at)).toISOString() : null;
    // Just past the last start, so it is inside the range asked for.
    const to = at.length ? new Date(Math.max(...at) + 1).toISOString() : null;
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

    const own = useMemo(() => (read?.key === key ? read.own : []), [read, key]);
    return useCallback(
        (startAt: string) => {
            const at = Date.parse(startAt);
            return own.find((o) => Date.parse(o.startAt) === at)?.state;
        },
        [own],
    );
}
