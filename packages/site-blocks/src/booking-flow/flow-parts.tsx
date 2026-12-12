import { phoneText } from "../lib/phone";
import { cn } from "../lib/utils";
import type { headerFacts } from "./flow-helpers";
import { kicker, pageTitle, zoneName } from "./flow-helpers";
import type { BookingService } from "./model";

/** The booking page's header. Drawn from `--site-*` only (gate G2). */

type Facts = ReturnType<typeof headerFacts>;

/** What can be booked, the place and the phone, and the zone times are in. */
export function BookingHeader({
    services,
    facts,
    businessName,
    timezone,
}: {
    services: BookingService[];
    facts: Facts;
    businessName: string;
    timezone: string;
}) {
    return (
        <section className="bg-site-hero-bg text-site-hero-fg">
            <div className="mx-auto max-w-[1060px] px-5 pb-[38px] pt-[34px]">
                <p className="text-site-accent-text text-xs font-semibold uppercase tracking-[0.14em]">
                    {kicker(services)}
                </p>
                <h1 className="font-site-heading mt-2.5 text-balance text-[clamp(34px,6vw,56px)] font-semibold leading-[1.02] tracking-[-0.035em]">
                    {pageTitle(services)}
                </h1>
                {facts.place ? (
                    <p className="mt-3 text-[14.5px] opacity-70">
                        {facts.place}
                    </p>
                ) : null}
                <p
                    className={cn(
                        "opacity-70",
                        facts.place
                            ? "mt-1.5 text-[13px]"
                            : "mt-3 text-[14.5px]",
                    )}
                >
                    {facts.place ? null : <>{businessName} · </>}
                    {facts.phone ? (
                        <>
                            <a
                                href={`tel:${facts.phone}`}
                                className="focus-visible:ring-site-accent rounded-sm underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2"
                            >
                                {phoneText(facts.phone)}
                            </a>{" "}
                            ·{" "}
                        </>
                    ) : null}
                    Times are in {zoneName(timezone)}
                </p>
            </div>
        </section>
    );
}

/**
 * The flow's one quiet line above its steps (DEC-289, 8 Dec): the phone as
 * a call link when the business has one, and the zone times are in. No
 * title, no address (that stays under Where in Your booking).
 */
export function FlowNote({
    phone,
    timezone,
    link,
}: {
    phone: string | null;
    timezone: string;
    /** The look's link style (`bookStyles(look).link`). */
    link: string;
}) {
    return (
        <p
            data-booking-note=""
            className="text-site-muted flex flex-wrap items-center gap-x-4 text-[14px] [overflow-wrap:anywhere]"
        >
            {/* A gap, not a dot, between the two: a dot ends the line when
            the zone wraps under the phone at 320px (audit 8 Dec). */}
            {phone ? (
                <a href={`tel:${phone}`} className={cn(link, "min-h-11")}>
                    {phoneText(phone)}
                </a>
            ) : null}
            <span>Times are in {zoneName(timezone)}</span>
        </p>
    );
}
