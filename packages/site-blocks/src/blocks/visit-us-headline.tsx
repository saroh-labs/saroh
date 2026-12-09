"use client";

import type { LookId } from "@saroh/block-contract";
import { ctaHref } from "@saroh/block-contract";

import { weekSummary } from "../lib/opening-hours";
import { phoneText } from "../lib/phone";
import type { PublicVisit } from "../lib/public-visit";
import { cn } from "../lib/utils";
import { LookIcon } from "../look-icons";
import { SocialIcon } from "../social-icons";
import { LAYOUT_SECTION, layoutButton } from "./layout-kit";
import { OpenLine } from "./visit-us-map";

const noPage = () => undefined;

/**
 * Visit us's `headline` layout (5 Dec board FTB-VisitUs E): the address
 * set as the headline, the section's title in a small line over it, Open
 * now and the week's hours in a line under it, then Directions, Call and,
 * when the business has it, WhatsApp, each with its mark.
 * The place is read from the storefront as the map layout reads it.
 *
 * OPEN NOW IS THE BROWSER'S (DEC-172 live facts): the cached page carries
 * the week's hours only; "Open now, closes 5 pm" arrives once the browser
 * has read its clock, on the business's wall clock (`OpenLine`). With no
 * address the title leads instead.
 */
export function VisitUsHeadline({
    look,
    title,
    address,
    extraLine,
    week,
    timeZone,
    now,
    closedDates,
    phone,
    directions,
    directionsLabel = null,
    callLabel = null,
    whatsapp = null,
    whatsappLabel = null,
}: {
    look?: LookId;
    title: string;
    address: string | null;
    extraLine: string | null;
    week: PublicVisit["hours"];
    timeZone: string;
    now?: Date;
    closedDates: readonly string[];
    phone: string | null;
    directions: string | null;
    /** The section's own button words (5 Dec); null, the defaults. */
    directionsLabel?: string | null;
    callLabel?: string | null;
    /** The business's WhatsApp link (the public contact read); null, none. */
    whatsapp?: string | null;
    whatsappLabel?: string | null;
}) {
    const hours = weekSummary(week, ", ");
    const big =
        "font-site-heading whitespace-pre-line text-[calc(2.75rem*var(--site-heading-scale))] leading-[1.02] tracking-[-0.01em] [overflow-wrap:anywhere] min-[900px]:text-[calc(5.5rem*var(--site-heading-scale))]";
    return (
        <section
            data-visit-headline=""
            className={cn(LAYOUT_SECTION, "text-site-fg grid gap-7")}
        >
            {address ? (
                <>
                    <h2
                        data-site-title=""
                        className="text-site-muted text-[15px] font-normal"
                    >
                        {title}
                    </h2>
                    <p data-visit-address="" className={big}>
                        {address}
                    </p>
                </>
            ) : (
                <h2 data-site-title="" className={big}>
                    {title}
                </h2>
            )}
            {week || hours ? (
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                    {week ? (
                        <OpenLine
                            week={week}
                            timeZone={timeZone}
                            now={now}
                            closedDates={closedDates}
                            todayHours={null}
                        />
                    ) : null}
                    {hours ? (
                        <p
                            data-visit-hours=""
                            className="text-site-body text-[15px]"
                        >
                            {hours}
                        </p>
                    ) : null}
                </div>
            ) : null}
            {extraLine ? (
                <p className="text-site-body text-[15px] leading-relaxed">
                    {extraLine}
                </p>
            ) : null}
            {directions || phone || whatsapp ? (
                <p className="flex flex-wrap gap-3">
                    {directions ? (
                        <a
                            href={directions}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={layoutButton(
                                look,
                                "fill",
                                "gap-2 max-[479px]:w-full",
                            )}
                        >
                            <LookIcon name="pin" look={look} size={18} />
                            {directionsLabel ?? "Directions"}
                        </a>
                    ) : null}
                    {phone ? (
                        <a
                            href={ctaHref(
                                { kind: "call", number: phone },
                                noPage,
                            )}
                            className={layoutButton(look, "outline", "gap-2")}
                        >
                            <LookIcon name="call" look={look} size={18} />
                            <span>
                                {`${callLabel ?? "Call"} `}
                                {phoneText(phone)}
                            </span>
                        </a>
                    ) : null}
                    {whatsapp ? (
                        <a
                            href={whatsapp}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={layoutButton(look, "outline", "gap-2")}
                        >
                            <SocialIcon
                                network="whatsapp"
                                className="size-[18px]"
                            />
                            {whatsappLabel ?? "WhatsApp"}
                        </a>
                    ) : null}
                </p>
            ) : null}
        </section>
    );
}
