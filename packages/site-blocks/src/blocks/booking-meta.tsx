"use client";

import type { LookId } from "@saroh/block-contract";

import { LookIcon } from "../look-icons";
import type { PublicService } from "./service-words";
import { formatDuration, servicePriceWords } from "./service-words";

/**
 * The service's length, with a clock, and its price, under a booking
 * layout's heading. Nothing until the service is known.
 */
export function BookingMeta({
    service,
    look,
}: {
    service: PublicService | null | undefined;
    look?: LookId;
}) {
    if (!service) return null;
    const price = servicePriceWords(service);
    return (
        <p
            data-booking-meta=""
            className="text-site-body flex flex-wrap items-center gap-x-6 gap-y-1 text-[15px]"
        >
            {service.durationMinutes > 0 ? (
                <span className="inline-flex items-center gap-2">
                    <LookIcon name="clock" look={look} size={18} />
                    {formatDuration(service.durationMinutes)}
                </span>
            ) : null}
            {price ? <span className="tabular-nums">{price}</span> : null}
        </p>
    );
}

/**
 * A day's word under its date: "3 times", or Closed (the business is),
 * Full (open, every time taken), or No times (open, nobody takes this
 * service then, or a read that cannot tell), as the booking page's own
 * day buttons say (`dayCountLabel`, UX-054).
 */
export function dayWord<
    D extends { starts: readonly unknown[]; closed: boolean; full?: boolean },
>(day: D): string {
    const n = day.starts.length;
    if (n > 0) return `${n} ${n === 1 ? "time" : "times"}`;
    if (day.closed) return "Closed";
    return day.full ? "Full" : "No times";
}
