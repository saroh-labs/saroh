import { chequesWaiting } from "@/lib/home/cheques";
import { sinceLinks } from "@/lib/home/last-day";
import { nextLine } from "@/lib/home/needs";
import { phoneFigures, phoneNext } from "@/lib/home/phone-home";
import { rankedCounts } from "@/lib/home/ranked";
import type { HomeModel } from "@/lib/home/service";
import { nextBookingSentence } from "@/lib/home/tiles";
import { showsGoing } from "@/lib/home/week";

import type { MomentView } from "@/lib/moments/keys";

import type { HomeSetup } from "@/components/home/dashboard/home-setup";
import {
    MoneyWeekCard,
    OwedCard,
    PaidCard,
} from "@/components/home/dashboard/money-cards";
import { NewsLine } from "@/components/home/dashboard/news-line";
import { TodayToMark } from "@/components/home/dashboard/today";
import { NeedsYou } from "@/components/home/needs-you/needs-you";
import { RankedNeeds } from "@/components/home/needs-you/ranked-needs";
import { useInlineActions } from "@/components/home/needs-you/use-inline-actions";
import { DaySheet, SinceYesterday } from "./day-sheet";
import { PhoneFigures } from "./phone-figures";
import { PhoneGoingLine } from "./phone-going-line";
import { PhoneNeeds } from "./phone-needs-list";
import { PhoneSetup } from "./setup-sheet";

/**
 * Home on a phone, simplified (DEC-171, plan U17, boards `HPHome`,
 * `HPSheets`, `HPMore`, `HPStates`), below 640px. The owner found every
 * earlier phone Home too cluttered; this one is a first screen of lines,
 * each opening what it stands for:
 *
 * 1. setup while it leads (fewer than half its steps done), as a card;
 * 2. three figures (A1), each opening its screen;
 * 3. the Next line, opening the day: Since yesterday, the day's rows with
 *    Mark arrived and Didn't come, Open the calendar;
 * 4. Needs you, one line per group (five, then Show N more), each opening
 *    its rows and actions in a sheet;
 * 5. How it's going, one sentence and the way into Insights;
 * 6. setup once most of it is done, one line that can be hidden;
 * 7. a new feature's news, one line, held while orders are very late.
 *
 * A booking waiting for its outcome is asked about under the figures
 * (HPHomePhone), with Came and Didn't come.
 *
 * DEC-310 adds, keeping all of the above: Money in this week, then Owed
 * to you beside Paid this week, under setup; and Needs you as one ranked
 * list (Today, This week, the advice folded) above the group lines, which
 * stay as "By kind" with their sheets and group actions. Both share one
 * set of inline actions, so a row done in one is done in the other.
 *
 * The + is New's (`new-sheet.tsx`, U5), drawn with the header. Nothing the
 * old phone Home offered is gone: the plan's "Capabilities today that must
 * stay" table says where each thing lives now.
 */
export function PhoneHome({
    home,
    setup,
    now,
    insights,
    news = null,
}: {
    home: HomeModel;
    setup: HomeSetup | null;
    now: Date;
    insights: boolean;
    /** A new feature: one line at the foot, below the fold (HPHomePhone). */
    news?: MomentView | null;
}) {
    const fresh = home.lastDay?.fresh ?? false;
    const today = home.lastDay?.date ?? home.today?.date ?? null;
    // A business with nothing sold, booked or paid yet has no day to
    // count: its first screen is setup and what will show (`HPStates`).
    const figures = fresh
        ? []
        : phoneFigures({ tiles: home.tiles, unavailable: home.unavailable });
    const next = fresh
        ? null
        : phoneNext({ tiles: home.tiles, today: home.today, now });
    const since = sinceLinks(home.lastDay);
    const groups = home.needGroups;
    const actions = useInlineActions();
    const ranked = home.needsRanked ?? null;
    const cheques = chequesWaiting(home.week);
    const owed = home.going?.owed ?? null;
    const paid =
        home.money && home.money.currencies.length > 0 ? home.money : null;

    return (
        // `min-w-0`: a grid item refuses to shrink below its content
        // otherwise, and the page scrolls sideways at 320px (#178, §18).
        <div
            data-phone-home=""
            // `pb-20`: the content ends above New's + button, so it never
            // covers a row (HPHomeNotes).
            className="grid min-w-0 content-start gap-[18px] pb-20"
        >
            {setup ? <PhoneSetup {...setup} slot="first" /> : null}

            {home.money !== undefined ? (
                <MoneyWeekCard money={home.money} layout="phone" />
            ) : null}
            {owed || paid ? (
                <div
                    data-home-row="owed-paid"
                    className={owed && paid ? "grid grid-cols-2 gap-3" : "grid"}
                >
                    {owed ? <OwedCard owed={owed} layout="phone" /> : null}
                    {paid ? <PaidCard money={paid} layout="phone" /> : null}
                </div>
            ) : null}

            <PhoneFigures figures={figures} />

            {home.today && !fresh ? (
                <TodayToMark today={home.today} now={now.toISOString()} />
            ) : null}

            {next ? (
                <DaySheet
                    next={next}
                    today={home.today}
                    since={since}
                    date={today}
                    now={now.toISOString()}
                    emptyNext={nextBookingSentence(
                        home.tiles?.bookingsToday,
                        today,
                    )}
                />
            ) : (
                // No day to open: the last 24 hours stay on Home itself.
                <SinceYesterday links={since} />
            )}

            {ranked ? (
                <RankedNeeds
                    rows={ranked}
                    doneToday={home.doneToday}
                    groups={groups}
                    actions={actions}
                    unavailable={home.unavailable}
                    next={nextLine(home.upcoming, now)}
                    fresh={fresh}
                    cheques={cheques}
                    // The line stays with the group lines below.
                    chequesBelow={groups !== null}
                    layout="phone"
                />
            ) : null}

            {groups ? (
                <PhoneNeeds
                    actions={actions}
                    heading={ranked ? "By kind" : "Needs you"}
                    groups={groups}
                    total={home.needGroupsTotal}
                    inProgress={
                        home.tiles?.toPack?.inProgress ?? home.ordersInProgress
                    }
                    unavailable={home.unavailable}
                    fresh={fresh}
                    dueToday={home.tiles?.toPack?.dueToday ?? 0}
                    cheques={cheques}
                    // The list above and these lines say one count.
                    open={
                        ranked
                            ? rankedCounts(ranked, { cheques, ...actions })
                                  .total
                            : undefined
                    }
                />
            ) : ranked ? null : (
                // An API from before Home A (U1): the flat list.
                <NeedsYou
                    needs={home.needs}
                    total={home.needsTotal}
                    inProgress={home.ordersInProgress}
                    unavailable={home.unavailable}
                    next={nextLine(home.upcoming, now)}
                />
            )}

            {home.going && showsGoing(home.going, fresh) ? (
                <PhoneGoingLine going={home.going} insights={insights} />
            ) : null}

            {setup ? <PhoneSetup {...setup} slot="late" /> : null}

            {news ? <NewsLine moment={news} /> : null}
        </div>
    );
}
