import { TextLink } from "@saroh/ui/text-link";
import { ChevronRight } from "lucide-react";

import type { HomeGoing, HomeGoingMore } from "@/lib/home/service";
import { goingMoreLine, MONTH_HREF } from "@/lib/home/week";
import { goingSentence } from "@/lib/insights/compare-words";

/**
 * How it's going on a phone (DEC-171, plan U17, R9, board `HPHome`): one
 * sentence, the last 7 days against the 7 before ("Last 7 days: ₹48,250,
 * up 12% on the 7 days before."), counts for a role without money, and
 * the way into Insights for whoever it is open to. The figures themselves
 * live in Insights. Nothing when none of it may be read.
 */
export function PhoneGoingLine({
    going,
    insights,
}: {
    going: HomeGoing & HomeGoingMore;
    insights: boolean;
}) {
    const sentence = goingSentence(going);
    // DEC-310's 4 weeks, bookings this week and came back, under it.
    const more = goingMoreLine(going);
    if (!sentence && !more) return null;
    return (
        <section aria-labelledby="home-phone-going" className="grid gap-2">
            <h2
                id="home-phone-going"
                data-ph-unmask=""
                className="font-display text-[17px] font-semibold tracking-[-0.02em]"
            >
                How it&apos;s going
            </h2>
            {sentence ? (
                <p className="text-pretty text-[15px] leading-normal text-foreground/90">
                    {sentence}
                </p>
            ) : null}
            {more ? (
                <p
                    data-going-more=""
                    className="text-pretty text-[13.5px] leading-normal text-muted-foreground"
                >
                    {more}
                </p>
            ) : null}
            {insights ? (
                <TextLink
                    href={MONTH_HREF}
                    data-ph-unmask=""
                    className="inline-flex items-center gap-0.5 justify-self-start text-[13.5px] coarse:min-h-11"
                >
                    Insights
                    <ChevronRight aria-hidden className="size-4" />
                </TextLink>
            ) : null}
        </section>
    );
}
