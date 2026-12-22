"use client";

import { FailedRead } from "@saroh/ui/failed-read";
import { IntentLink } from "@saroh/ui/intent-link";
import { cn } from "@saroh/ui/lib/utils";
import { Segmented } from "@saroh/ui/segmented";
import { TextLink } from "@saroh/ui/text-link";
import type { ReactNode } from "react";
import { useId, useState } from "react";

import { formatMoney } from "@/lib/format/money";
import {
    chartLines,
    moneyCurrency,
    owedCard,
    paidRows,
    paymentsLine,
    todayLine,
    usualBill,
    WEEKDAYS,
    weekLine,
} from "@/lib/home/money-week";
import type {
    HomeGoingOwed,
    HomeMoneyWeek,
    HomeMoneyWeekCurrency,
} from "@/lib/home/service";
import { useHomeReadAgain } from "@/lib/home/use-home";

/**
 * The money cards DEC-310 adds to Home (boards Home desk, Home phone,
 * Home states): Money in this week, How you were paid this week and Owed
 * to you. Each is drawn only with what the API sent: `money` comes only
 * with `payment:read` on the business's Home, so a role without it gets
 * none of these amounts. Money is what Saroh records, never a payout.
 */

const CARD =
    "grid min-w-0 content-start gap-3 rounded-xl border border-border bg-card p-4";
const HEADING =
    "font-display text-[17px] font-semibold leading-[1.25] tracking-[-0.02em]";
// Smaller on a narrow phone, where two cards share a row, and never wider
// than its card: a large total (₹1,11,11,700) wraps before it pushes Home
// sideways.
const FIGURE =
    "max-w-full font-display text-[clamp(20px,6.5vw,28px)] font-semibold leading-none tabular-nums tracking-[-0.03em] [overflow-wrap:anywhere]";

/** The money card's state: the read failed, nothing yet, or the week. */
export function MoneyWeekCard({
    money,
    layout = "desk",
}: {
    /** Null: its read failed (named in `unavailable`). */
    money: HomeMoneyWeek | null;
    layout?: "desk" | "phone";
}) {
    const headingId = useId();
    const [chosen, setChosen] = useState<string | null>(null);
    const readAgain = useHomeReadAgain();
    const c = money ? moneyCurrency(money, chosen) : null;

    return (
        <section
            aria-labelledby={headingId}
            data-home-card="money"
            className={CARD}
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id={headingId} data-ph-unmask="" className={HEADING}>
                    {money && !c ? "Money in" : "Money in this week"}
                </h2>
                {money && money.currencies.length > 1 && c ? (
                    <Segmented
                        label="Currency"
                        size="sm"
                        options={money.currencies.map((x) => ({
                            value: x.currency,
                            label: x.currency,
                        }))}
                        value={c.currency}
                        onValueChange={setChosen}
                    />
                ) : null}
            </div>
            {money === null ? (
                <FailedRead
                    things="money in"
                    onRetry={readAgain ? () => void readAgain() : undefined}
                />
            ) : !c ? (
                <div data-ph-unmask="" className="grid gap-1">
                    <p className="text-[15px] font-semibold">
                        Your first sale will show here
                    </p>
                    <p className="text-pretty text-[13px] leading-[1.5] text-muted-foreground">
                        Each payment you record in Saroh and each online payment
                        adds up here, with this week against last week.
                    </p>
                </div>
            ) : (
                <MoneyWeekBody money={money} c={c} layout={layout} />
            )}
        </section>
    );
}

function MoneyWeekBody({
    money,
    c,
    layout,
}: {
    money: HomeMoneyWeek;
    c: HomeMoneyWeekCurrency;
    layout: "desk" | "phone";
}) {
    const usual = usualBill(c);
    const payments = paymentsLine(c);
    const stats = [
        {
            key: "today",
            label: "Today so far",
            value: formatMoney(c.today.amountMinor, c.currency),
            sub: todayLine(
                c,
                money.today,
                layout === "phone" ? "short" : "long",
            ),
        },
        ...(layout === "desk"
            ? [
                  { key: "usual", label: "Usual bill", ...usual },
                  { key: "payments", label: "Payments this week", ...payments },
              ]
            : []),
    ];
    return (
        <>
            <div className="grid gap-1" data-ph-mask="">
                <IntentLink
                    href={money.href}
                    className={cn(
                        FIGURE,
                        // A thumb's height on touch (44px), as every Home control.
                        "inline-flex items-center justify-self-start rounded text-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 coarse:min-h-11",
                    )}
                >
                    {formatMoney(c.soFar.amountMinor, c.currency)}
                </IntentLink>
                <p
                    data-money-line=""
                    className="text-pretty text-[13px] leading-[1.5] text-neutral-700 dark:text-muted-foreground"
                >
                    {weekLine(c)}
                </p>
            </div>
            <WeekChart c={c} />
            <dl
                className={cn(
                    "grid gap-3 border-t border-border pt-3",
                    layout === "desk" && "sm:grid-cols-3",
                )}
                data-ph-mask=""
            >
                {stats.map((s) => (
                    <div
                        key={s.key}
                        className="grid min-w-0 content-start gap-0.5"
                    >
                        <dt className="text-[12.5px] text-muted-foreground">
                            {s.label}
                        </dt>
                        <dd className="font-display text-[17px] font-semibold tabular-nums tracking-[-0.02em]">
                            {s.value}
                        </dd>
                        <dd className="text-pretty text-xs leading-[1.4] text-neutral-700 dark:text-muted-foreground">
                            {s.sub}
                        </dd>
                    </div>
                ))}
            </dl>
        </>
    );
}

/**
 * This week's running total against last week's, day by day: last week
 * dashed and quiet, this week in ink to today, today marked in the brand
 * colour. Drawn by hand, as Insights' money chart is; the figure it shows
 * is said in words for a screen reader.
 */
export function WeekChart({ c }: { c: HomeMoneyWeekCurrency }) {
    const line = chartLines(c);
    return (
        <figure className="grid gap-1" data-ph-mask="">
            <svg
                role="img"
                aria-label={line.label}
                viewBox="-4 -4 308 108"
                preserveAspectRatio="none"
                className="h-[96px] w-full overflow-visible"
            >
                <polyline
                    data-line="last"
                    points={line.last}
                    fill="none"
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    vectorEffect="non-scaling-stroke"
                    className="stroke-neutral-400 dark:stroke-neutral-500"
                />
                {line.now ? (
                    <polyline
                        data-line="now"
                        points={line.now}
                        fill="none"
                        strokeWidth={2.25}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        vectorEffect="non-scaling-stroke"
                        className="stroke-foreground"
                    />
                ) : null}
                {line.today ? (
                    <circle
                        cx={line.today.x}
                        cy={line.today.y}
                        r={3.5}
                        vectorEffect="non-scaling-stroke"
                        className="fill-brand stroke-card"
                        strokeWidth={2}
                    />
                ) : null}
            </svg>
            <div
                aria-hidden
                className="flex justify-between text-[11px] text-muted-foreground"
            >
                {WEEKDAYS.map((d) => (
                    <span key={d}>{d}</span>
                ))}
            </div>
            <figcaption className="flex flex-wrap gap-x-3 text-[11.5px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                    <span
                        aria-hidden
                        className="inline-block h-0.5 w-3.5 bg-foreground"
                    />
                    This week
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span
                        aria-hidden
                        className="inline-block w-3.5 border-t-2 border-dashed border-neutral-400 dark:border-neutral-500"
                    />
                    Last week
                </span>
            </figcaption>
        </figure>
    );
}

/** How you were paid this week: online against in person, recorded in Saroh. */
export function PaidCard({
    money,
    layout = "desk",
}: {
    money: HomeMoneyWeek;
    layout?: "desk" | "phone";
}) {
    const headingId = useId();
    const c = moneyCurrency(money, null);
    if (!c) return null;
    const paid = paidRows(c);
    return (
        <section
            aria-labelledby={headingId}
            data-home-card="paid"
            className={CARD}
        >
            <h2 id={headingId} data-ph-unmask="" className={HEADING}>
                {layout === "phone"
                    ? "Paid this week"
                    : "How you were paid this week"}
            </h2>
            <div className="grid gap-1" data-ph-mask="">
                <p className={FIGURE}>{paid.total}</p>
                <p className="text-[13px] text-neutral-700 dark:text-muted-foreground">
                    {layout === "phone" ? paid.phone : paid.line}
                </p>
            </div>
            {layout === "desk" ? (
                <ul className="grid gap-2.5" data-ph-mask="">
                    {paid.rows.map((r) => (
                        <li
                            key={r.key}
                            className="grid grid-cols-[1fr_auto] gap-x-2.5 gap-y-1"
                        >
                            <span className="grid gap-0.5">
                                <span className="text-[13.5px] font-semibold">
                                    {r.label}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                    {r.sub}
                                </span>
                            </span>
                            <span className="text-right text-[13.5px] font-semibold tabular-nums">
                                {r.amount}
                            </span>
                            <span
                                aria-hidden
                                className="col-span-2 h-1.5 overflow-hidden rounded bg-muted"
                            >
                                <span
                                    className="block h-full bg-foreground/70"
                                    style={{ width: `${r.share}%` }}
                                />
                            </span>
                        </li>
                    ))}
                </ul>
            ) : null}
        </section>
    );
}

/**
 * Owed to you: what is owed, how many bills and how much is more than a
 * month late, then the three ages as bars of their share (the age-bar
 * pattern of Insights' "Who owes me?"), each opening its bills. Remind
 * all is the bills group's own, handed in. Without `payment:read` the API
 * sends no amounts and the card counts bills.
 */
export function OwedCard({
    owed,
    remindAll = null,
    layout = "desk",
    footnote = null,
}: {
    owed: HomeGoingOwed;
    remindAll?: ReactNode;
    layout?: "desk" | "phone";
    /** "The late ones are at the top of Needs you below." */
    footnote?: string | null;
}) {
    const headingId = useId();
    const card = owedCard(owed);
    return (
        <section
            aria-labelledby={headingId}
            data-home-card="owed"
            className={CARD}
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id={headingId} data-ph-unmask="" className={HEADING}>
                    Owed to you
                </h2>
                {remindAll}
            </div>
            <div className="grid gap-1" data-ph-mask="">
                <IntentLink
                    href={owed.href}
                    className={cn(
                        FIGURE,
                        // A thumb's height on touch (44px), as every Home control.
                        "inline-flex items-center justify-self-start rounded text-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 coarse:min-h-11",
                    )}
                >
                    {card.value}
                </IntentLink>
                <p className="text-[13px] text-neutral-700 dark:text-muted-foreground">
                    {card.sub}
                </p>
                {card.others.length > 0 ? (
                    <p className="text-xs text-muted-foreground">
                        Also {card.others.join(" + ")}
                    </p>
                ) : null}
            </div>
            {layout === "desk" && owed.bills > 0 ? (
                <ul className="grid gap-1" data-ph-mask="">
                    {card.rows.map((r) => (
                        <li key={r.key}>
                            <IntentLink
                                href={r.href}
                                data-owed-age={r.key}
                                aria-label={`${r.label}: ${r.value}`}
                                className="grid grid-cols-[1fr_auto] gap-x-2.5 gap-y-1 rounded-md py-1 text-[13px] text-foreground hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring coarse:min-h-11"
                            >
                                <span className="text-neutral-700 dark:text-muted-foreground">
                                    {r.label}
                                </span>
                                <span className="text-right font-semibold tabular-nums">
                                    {r.value}
                                </span>
                                <span
                                    aria-hidden
                                    className="col-span-2 h-2 overflow-hidden rounded bg-muted"
                                >
                                    <span
                                        className={cn(
                                            "block h-full",
                                            r.key === "lateOver30"
                                                ? "bg-destructive"
                                                : r.key === "late1to30"
                                                  ? "bg-brand"
                                                  : "bg-neutral-400 dark:bg-neutral-500",
                                        )}
                                        style={{ width: `${r.share}%` }}
                                    />
                                </span>
                            </IntentLink>
                        </li>
                    ))}
                </ul>
            ) : null}
            {footnote ? (
                <p className="text-xs text-muted-foreground">{footnote}</p>
            ) : null}
            {layout === "desk" ? (
                <TextLink
                    data-ph-unmask=""
                    href={owed.href}
                    className="justify-self-start text-[13px] coarse:min-h-11"
                >
                    See unpaid bills
                </TextLink>
            ) : null}
        </section>
    );
}
