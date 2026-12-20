import { chequesWaiting } from "@/lib/home/cheques";
import { oldestLateDays } from "@/lib/home/late-orders";
import { nextLine } from "@/lib/home/needs";
import type { HomeModel } from "@/lib/home/service";
import { nextBookingSentence, tileViews } from "@/lib/home/tiles";
import { goingCards, goingIntro, showsGoing } from "@/lib/home/week";
import type { MomentView } from "@/lib/moments/keys";

import { NeedGroups } from "@/components/home/needs-you/need-groups";
import { NeedsYou } from "@/components/home/needs-you/needs-you";
import { RankedNeeds } from "@/components/home/needs-you/ranked-needs";
import { useInlineActions } from "@/components/home/needs-you/use-inline-actions";
import { TakeMoneyChecklist } from "@/components/home/setup/take-money-checklist";
import type { HomeSetup } from "./home-setup";
import { HowItsGoing } from "./how-its-going";
import { MoneyRow, OwedRemindAll } from "./money-row";
import { NewsLine } from "./news-line";
import { Today } from "./today";
import { TodayTiles } from "./today-tiles";

/**
 * Home A at a desk (DEC-171, Home plan U6, boards `HAPageD`, `HAQuietD`,
 * `HAMondayD`, `HAMemberD`, `HAFailedD`, `HAGettingSetUpD`), from 640px:
 *
 * 1. the tiles: today at a glance, each opening its screen;
 * 2. Needs you, grouped by kind, with Today beside it from a wide desk;
 *    setup at the foot of the work column as one line once most of it is
 *    done (it leads the page, above the tiles, while less than half is);
 * 3. beside it (HPHomeDesk), How it's going as rows (the last 7 days
 *    against the 7 before, and the way into Insights), then a new
 *    feature's news as one line, under the work.
 *
 * DEC-306 adds, keeping all of the above: under the tiles, Money in this
 * week beside Owed to you and How you were paid (`money-row.tsx`); Needs
 * you as one ranked list when the API sends it (the groups otherwise);
 * How it's going's 4 weeks, bookings this week and came back.
 *
 * The header, the notice naming a part that couldn't load, and setup while
 * it leads are drawn above, once, by `HomeDashboard`, for both layouts.
 */
export function HomeDesk({
    home,
    setup,
    now,
    insights,
    news = null,
}: {
    home: HomeModel;
    setup: HomeSetup | null;
    now: Date;
    /** Whether "See how the month went" is offered. */
    insights: boolean;
    /** A new feature, already held back while orders are very late. */
    news?: MomentView | null;
}) {
    const fresh = home.lastDay?.fresh ?? false;
    const today = home.lastDay?.date ?? home.today?.date ?? null;
    const tiles = tileViews({
        tiles: home.tiles,
        unavailable: home.unavailable,
        today,
        fresh,
        oldestLate: oldestLateDays(home, now),
    });
    const next =
        nextBookingSentence(home.tiles?.bookingsToday, today, "Next booking") ??
        nextLine(home.upcoming, now);
    const going = showsGoing(home.going, fresh)
        ? goingCards(
              home.going,
              home.unavailable.map((u) => u.label),
          )
        : [];
    const groups = home.needGroups;
    const showsGoingHere = going.length > 0 && home.going !== null;
    const side = home.today !== null || showsGoingHere || news !== null;
    // One set of inline actions for the ranked list and Owed to you's
    // Remind all, so their hold is Home's one slot.
    const actions = useInlineActions();
    const ranked = home.needsRanked ?? null;
    const bills = groups?.find((g) => g.kind === "BILLS") ?? null;
    // Remind all sits on Owed to you when that card is drawn.
    const owedHere = ranked !== null && !!home.going?.owed;

    return (
        <div className="grid gap-[22px]">
            <TodayTiles tiles={tiles} />

            {side ? null : (
                <MoneyRow
                    money={home.money}
                    owed={home.going?.owed ?? null}
                    remindAll={
                        owedHere && bills ? (
                            <OwedRemindAll group={bills} actions={actions} />
                        ) : null
                    }
                    footnote={
                        owedHere && (home.going?.owed?.overdue ?? 0) > 0
                            ? "The late ones are at the top of Needs you."
                            : null
                    }
                />
            )}

            <div
                className={
                    side
                        ? "grid items-start gap-[22px] min-[1100px]:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]"
                        : "grid items-start gap-[22px]"
                }
            >
                {/* `min-w-0` on both columns: a grid item refuses to shrink
                    below its content otherwise (#178, §18). */}
                <div className="grid min-w-0 content-start gap-[18px]">
                    {side ? (
                        <MoneyRow
                            only="main"
                            money={home.money}
                            owed={home.going?.owed ?? null}
                            remindAll={
                                owedHere && bills ? (
                                    <OwedRemindAll
                                        group={bills}
                                        actions={actions}
                                    />
                                ) : null
                            }
                            footnote={
                                owedHere && (home.going?.owed?.overdue ?? 0) > 0
                                    ? "The late ones are at the top of Needs you."
                                    : null
                            }
                        />
                    ) : null}
                    {ranked ? (
                        <RankedNeeds
                            rows={ranked}
                            doneToday={home.doneToday}
                            groups={groups}
                            actions={actions}
                            unavailable={home.unavailable}
                            next={next}
                            fresh={fresh}
                            inProgress={
                                home.tiles?.toPack?.inProgress ??
                                home.ordersInProgress
                            }
                            cheques={chequesWaiting(home.week)}
                            remindAll={
                                owedHere
                                    ? undefined
                                    : (g) => (
                                          <OwedRemindAll
                                              group={g}
                                              actions={actions}
                                          />
                                      )
                            }
                            after={
                                setup ? (
                                    <TakeMoneyChecklist
                                        {...setup}
                                        slot="late"
                                        compact
                                    />
                                ) : null
                            }
                        />
                    ) : groups ? (
                        <NeedGroups
                            groups={groups}
                            total={home.needGroupsTotal}
                            inProgress={
                                home.tiles?.toPack?.inProgress ??
                                home.ordersInProgress
                            }
                            unavailable={home.unavailable}
                            next={next}
                            fresh={fresh}
                            dueToday={home.tiles?.toPack?.dueToday ?? 0}
                            cheques={chequesWaiting(home.week)}
                            setup={setup}
                        />
                    ) : (
                        // An API from before Home A (U1): the flat list.
                        <NeedsYou
                            needs={home.needs}
                            total={home.needsTotal}
                            inProgress={home.ordersInProgress}
                            unavailable={home.unavailable}
                            next={nextLine(home.upcoming, now)}
                        />
                    )}
                    {setup && !groups && !ranked ? (
                        <TakeMoneyChecklist {...setup} slot="late" compact />
                    ) : null}
                </div>
                {side ? (
                    <div className="grid min-w-0 content-start gap-[22px]">
                        <MoneyRow
                            only="side"
                            money={home.money}
                            owed={home.going?.owed ?? null}
                            remindAll={
                                owedHere && bills ? (
                                    <OwedRemindAll
                                        group={bills}
                                        actions={actions}
                                    />
                                ) : null
                            }
                            footnote={
                                owedHere && (home.going?.owed?.overdue ?? 0) > 0
                                    ? "The late ones are at the top of Needs you."
                                    : null
                            }
                        />
                        {home.today ? (
                            <Today
                                today={home.today}
                                now={now.toISOString()}
                                layout="desk"
                                emptyNext={nextBookingSentence(
                                    home.tiles?.bookingsToday,
                                    today,
                                )}
                            />
                        ) : null}
                        {showsGoingHere && home.going ? (
                            <HowItsGoing
                                cards={going}
                                intro={goingIntro(home.going)}
                                insights={insights}
                                layout="rows"
                            />
                        ) : null}
                        {news ? <NewsLine moment={news} /> : null}
                    </div>
                ) : null}
            </div>
        </div>
    );
}
