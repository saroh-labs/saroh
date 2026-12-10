"use client";

import type { PublicVisit } from "../lib/public-visit";
import { cn } from "../lib/utils";
import { hoursRows } from "./hours";
import { LAYOUT_SECTION, layoutH2 } from "./layout-kit";
import { VisitButtons } from "./visit-us-headline";
import { HoursTable, OpenLine, useBrowserWeekday } from "./visit-us-map";

/**
 * Visit us's `default` layout in Classic (board FTB-VisitUs A, DEC-295):
 * the heading on the left at the section size; on the right a card with
 * Open now (the browser's), the address in the heading face, the week by
 * day with today marked, Directions, Call and WhatsApp, and the owner's
 * line under them. On a phone the card follows the heading.
 */
export function VisitUsDefault({
    title,
    address,
    extraLine,
    week,
    timeZone,
    now,
    closedDates,
    phone,
    directions,
    directionsLabel,
    callLabel,
    whatsapp,
    whatsappLabel,
}: {
    title: string;
    address: string | null;
    extraLine: string | null;
    week: PublicVisit["hours"];
    timeZone: string;
    now?: Date;
    closedDates: readonly string[];
    phone: string | null;
    directions: string | null;
    directionsLabel: string | null;
    callLabel: string | null;
    whatsapp: string | null;
    whatsappLabel: string | null;
}) {
    const today = useBrowserWeekday(timeZone, now);
    const rows = hoursRows(week, true);
    return (
        <section
            data-visit-default=""
            className={cn(
                LAYOUT_SECTION,
                "text-site-fg grid items-start gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-12 lg:gap-20",
            )}
        >
            <h2 data-site-title="" className={layoutH2()}>
                {title}
            </h2>
            <div className="border-site-border bg-site-surface grid min-w-0 content-start gap-5 rounded-[var(--site-radius)] border p-6 md:p-8">
                {week ? (
                    <OpenLine
                        week={week}
                        timeZone={timeZone}
                        now={now}
                        closedDates={closedDates}
                        todayHours={null}
                    />
                ) : null}
                {address ? (
                    <p
                        data-visit-address=""
                        className="font-site-heading whitespace-pre-line text-[calc(1.5rem*var(--site-heading-scale))] leading-snug [overflow-wrap:anywhere] md:text-[calc(1.625rem*var(--site-heading-scale))]"
                    >
                        {address}
                    </p>
                ) : null}
                {rows ? <HoursTable rows={rows} today={today} /> : null}
                <VisitButtons
                    phone={phone}
                    directions={directions}
                    directionsLabel={directionsLabel}
                    callLabel={callLabel}
                    whatsapp={whatsapp}
                    whatsappLabel={whatsappLabel}
                />
                {extraLine ? (
                    <p
                        data-visit-extra=""
                        className="text-site-muted text-[14px] leading-relaxed"
                    >
                        {extraLine}
                    </p>
                ) : null}
            </div>
        </section>
    );
}
