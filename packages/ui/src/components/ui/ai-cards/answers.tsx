"use client";

import { Info } from "lucide-react";
import type * as React from "react";
import { useState } from "react";

import { nameInitials } from "../../../lib/names";
import { cn } from "../../../lib/utils";
import { Avatar, AvatarFallback } from "../avatar";
import { Button } from "../button";
import { ListTable, listTable, ListTableHead } from "../list-table";
import {
    AiBarsSkeleton,
    AiCard,
    AiCardTitle,
    AiFacts,
    AiMuted,
    AiPill,
    linkClass,
    PlainLink,
} from "./frame";
import type {
    AiInfoCardData,
    AiLink,
    AiProductsData,
    AiRecordData,
    AiSlotsData,
    AiStatData,
    AiTableData,
} from "./types";
import { appHref, productInitials } from "./words";

/**
 * The cards under an answer: what a tool found, typed by the API, never
 * the model's text (DEC-220, DEC-308). The only pictures are those the
 * host's `imageSrc` vets (Saroh's own media host) and the only links are
 * the app's own routes; anything else is dropped here too.
 */

export interface AnswerCardProps {
    card: AiInfoCardData;
    /** Book here on a free-times card (AF 4); absent, the card has none. */
    onBook?: (serviceId: string, startsAt: string) => Promise<void>;
    phone?: boolean;
    /** How a link is drawn (the app's router link); a plain `<a>` by default. */
    link?: AiLink;
    /** A product cover's address when it is one to draw, else null. None by default. */
    imageSrc?: (url: string | null) => string | null;
    /** A stat card still filling in: its figure first, then its bars. */
    state?: "partial" | "done";
}

const noImages = () => null;

export function AnswerCard({
    card,
    onBook,
    phone = false,
    link = PlainLink,
    imageSrc = noImages,
    state = "done",
}: AnswerCardProps) {
    switch (card.kind) {
        case "products":
            return (
                <ProductsCard
                    card={card.data}
                    link={link}
                    imageSrc={imageSrc}
                />
            );
        case "slots":
            return <SlotsCard card={card.data} onBook={onBook} phone={phone} />;
        case "record":
            return <RecordCard card={card.data} link={link} />;
        case "stat":
            return <StatCard card={card.data} link={link} state={state} />;
        default:
            return <TableCard card={card.data} link={link} />;
    }
}

/** The card's way into the app, as an underlined link. */
function CardLink({
    target,
    link: Link,
}: {
    target?: { label: string; href: string };
    link: AiLink;
}) {
    const href = appHref(target?.href);
    if (!href || !target) return null;
    return (
        <Link href={href} className={linkClass}>
            {target.label}
        </Link>
    );
}

/**
 * One record (catalogue 2): who or what, its state in words, a few facts,
 * and the way into Saroh.
 */
export function RecordCard({
    card,
    link = PlainLink,
}: {
    card: AiRecordData;
    link?: AiLink;
}) {
    return (
        <AiCard label={card.title}>
            <div className="flex min-w-0 items-center gap-2.5">
                {card.person ? (
                    <Avatar size="list" aria-hidden>
                        <AvatarFallback>
                            {nameInitials(card.person)}
                        </AvatarFallback>
                    </Avatar>
                ) : null}
                <div className="min-w-0 flex-1">
                    <p className="m-0 font-display text-[15px] font-semibold tracking-[-0.02em] [overflow-wrap:anywhere]">
                        {card.title}
                    </p>
                    {card.subtitle ? <AiMuted>{card.subtitle}</AiMuted> : null}
                </div>
                {card.status ? (
                    <AiPill tone={card.status.tone}>{card.status.label}</AiPill>
                ) : null}
            </div>
            <AiFacts rows={card.fields} />
            {card.link ? (
                <div>
                    <CardLink target={card.link} link={link} />
                </div>
            ) : null}
        </AiCard>
    );
}

/**
 * A period's figure (catalogue 1): the count, how it compares, and a bar
 * each, the busiest in Ink. `partial`: the figure has landed, the bars not.
 */
export function StatCard({
    card,
    link = PlainLink,
    state = "done",
}: {
    card: AiStatData;
    link?: AiLink;
    state?: "partial" | "done";
}) {
    const bars = card.bars ?? [];
    const top = Math.max(0, ...bars.map((b) => b.value));
    const busiest = bars.find((b) => b.value === top);
    const partial = state === "partial";
    return (
        <AiCard
            label={partial ? `${card.title}, partly loaded` : card.title}
            busy={partial}
        >
            <AiCardTitle aside={<AiMuted>{card.period}</AiMuted>}>
                {card.title}
            </AiCardTitle>
            <div>
                <p className="m-0 font-display text-4xl font-semibold tabular-nums leading-none tracking-[-0.02em]">
                    {card.figure}
                </p>
                {card.compare ? (
                    <AiMuted className="mt-1.5">{card.compare}</AiMuted>
                ) : null}
            </div>
            {partial ? (
                <AiBarsSkeleton />
            ) : bars.length > 1 && top > 0 ? (
                <div
                    role="img"
                    aria-label={`${card.title} by ${bars.length === 7 ? "day" : "period"}, busiest ${busiest?.label} with ${top}`}
                    className="flex flex-col gap-1"
                >
                    <div className="flex h-[72px] items-end gap-2.5">
                        {bars.map((b) => (
                            <div
                                key={b.label}
                                className={cn(
                                    "flex-1 rounded",
                                    b.value === top
                                        ? "bg-foreground"
                                        : "bg-border-strong",
                                )}
                                style={{
                                    height: `${Math.max(4, (b.value / top) * 100)}%`,
                                }}
                            />
                        ))}
                    </div>
                    <div aria-hidden className="flex gap-2.5">
                        {bars.map((b) => (
                            <span
                                key={b.label}
                                className="flex-1 truncate text-center text-[11px] text-muted-foreground"
                            >
                                {b.label}
                            </span>
                        ))}
                    </div>
                </div>
            ) : null}
            {card.link ? (
                <div className="flex justify-end">
                    <CardLink target={card.link} link={link} />
                </div>
            ) : null}
        </AiCard>
    );
}

/**
 * Free times (AF 3): one row a day with Book here, which drafts that
 * day's first free start (AF 4). Picking never saves: Book here makes a
 * draft to confirm.
 */
export function SlotsCard({
    card,
    onBook,
    phone = false,
}: {
    card: AiSlotsData;
    onBook?: (serviceId: string, startsAt: string) => Promise<void>;
    phone?: boolean;
}) {
    const [busy, setBusy] = useState<string | null>(null);
    return (
        <section aria-label={card.title} className="flex flex-col gap-2">
            <ul className="m-0 list-none overflow-hidden rounded-[14px] border border-border bg-card p-0">
                {card.days.map((d) => (
                    <li
                        key={d.startsAt}
                        className="flex min-h-[68px] items-center gap-3 border-t border-muted px-[18px] py-2 first:border-t-0 max-sm:px-4"
                    >
                        <div className="min-w-0 flex-1">
                            <b className="block text-sm font-semibold">
                                {d.label}
                            </b>
                            <span className="block font-mono text-[13px] text-neutral-700 dark:text-foreground">
                                {d.range}
                            </span>
                        </div>
                        {onBook ? (
                            <Button
                                type="button"
                                variant="outline"
                                className={cn(
                                    "shrink-0",
                                    phone ? "h-11" : "h-10",
                                )}
                                aria-label={`Book ${card.serviceName} here, ${d.label}`}
                                disabled={busy !== null}
                                aria-busy={busy === d.startsAt}
                                onClick={async () => {
                                    setBusy(d.startsAt);
                                    try {
                                        await onBook(
                                            card.serviceId,
                                            d.startsAt,
                                        );
                                    } finally {
                                        setBusy(null);
                                    }
                                }}
                            >
                                Book here
                            </Button>
                        ) : null}
                    </li>
                ))}
            </ul>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[12.5px] text-muted-foreground">
                <Info className="size-3.5 shrink-0" aria-hidden />
                <span>
                    {card.serviceName}&apos;s free starts. Your Calendar
                    isn&apos;t marked with them.
                    {card.more ? ` +${card.more} more days.` : ""}
                    {card.later
                        ? " There are more after these: ask for a later day."
                        : ""}
                </span>
            </div>
        </section>
    );
}

function Foot({
    more,
    target,
    link: Link,
}: {
    more?: number;
    target?: { label: string; href: string };
    link: AiLink;
}) {
    const href = appHref(target?.href);
    if (!more && !href) return null;
    return (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[12.5px] text-muted-foreground">
            <Info className="size-3.5 shrink-0" aria-hidden />
            {more ? <span>+{more} more</span> : null}
            {href && target ? (
                <Link
                    href={href}
                    className="font-medium text-foreground underline underline-offset-2"
                >
                    {target.label} ›
                </Link>
            ) : null}
        </div>
    );
}

export function ProductsCard({
    card,
    link: Link = PlainLink,
    imageSrc = noImages,
}: {
    card: AiProductsData;
    link?: AiLink;
    imageSrc?: (url: string | null) => string | null;
}) {
    return (
        <section aria-label={card.title} className="flex flex-col gap-2">
            <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-2 p-0">
                {card.items.map((p) => {
                    const src = imageSrc(p.imageUrl);
                    const href = appHref(p.href);
                    const body = (
                        <>
                            {src ? (
                                <img
                                    src={src}
                                    alt=""
                                    aria-hidden
                                    loading="lazy"
                                    className="aspect-square w-full rounded-[8px] bg-muted object-cover"
                                />
                            ) : (
                                <span
                                    aria-hidden
                                    className="flex aspect-square w-full items-center justify-center rounded-[8px] bg-muted font-display text-lg font-semibold text-neutral-700 dark:text-foreground"
                                >
                                    {productInitials(p.name)}
                                </span>
                            )}
                            <span className="line-clamp-2 text-[13px] font-medium leading-snug">
                                {p.name}
                            </span>
                            <span className="flex flex-col text-[12px] tabular-nums leading-snug text-muted-foreground">
                                {p.price ? <span>{p.price}</span> : null}
                                {p.sold !== null ? (
                                    <span className="text-foreground">
                                        {p.sold} sold
                                        {p.amount ? ` · ${p.amount}` : ""}
                                    </span>
                                ) : null}
                                {p.stock !== null ? (
                                    <span>
                                        {p.stock > 0
                                            ? `${p.stock} in stock`
                                            : "Out of stock"}
                                    </span>
                                ) : null}
                            </span>
                        </>
                    );
                    const box =
                        "flex h-full flex-col gap-1.5 rounded-[10px] border border-border bg-card p-2";
                    return (
                        <li key={p.id}>
                            {href ? (
                                <Link
                                    href={href}
                                    className={cn(
                                        box,
                                        listTable.wash,
                                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                    )}
                                >
                                    {body}
                                </Link>
                            ) : (
                                <div className={box}>{body}</div>
                            )}
                        </li>
                    );
                })}
            </ul>
            <Foot more={card.more} target={card.link} link={Link} />
        </section>
    );
}

/**
 * The table on a phone: it fits 390px, never scrolls sideways. The first
 * column (the row's link) stays, the second when it is words, and figures
 * up to three columns in all; the rest fold into one quiet line under the
 * words column, as the app's phone rows read ("Paid · 12 Oct").
 */
export function phoneLayout(
    columns: readonly string[],
    numeric: ReadonlySet<number>,
) {
    const all = columns.map((_, i) => i);
    const shown = [0];
    if (columns.length > 1 && !numeric.has(1)) shown.push(1);
    for (const i of all) {
        if (shown.length >= 3) break;
        if (numeric.has(i) && !shown.includes(i)) shown.push(i);
    }
    const folded = all.filter((i) => !shown.includes(i));
    const host = shown.includes(1) && !numeric.has(1) ? 1 : 0;
    const tracks = shown.map((i) =>
        numeric.has(i)
            ? "max-content"
            : i === 0 && host === 1
              ? "fit-content(40%)"
              : "minmax(0,1fr)",
    );
    return { shown, folded, host, tracks: tracks.join(" ") };
}

export function TableCard({
    card,
    link: Link = PlainLink,
}: {
    card: AiTableData;
    link?: AiLink;
}) {
    const numeric = new Set(card.numeric ?? []);
    const rowHref = (r: number) => appHref(card.hrefs?.[r] ?? undefined);
    const phone = phoneLayout(card.columns, numeric);
    // One grid for the table, the head and rows on its columns (subgrid),
    // so every row lines up. At the desk the first column takes the room it
    // needs and the rest share what's left; on a phone `phoneLayout` picks
    // the columns that fit and folds the rest under the row's words.
    const cols = {
        "--cols": Math.max(1, card.columns.length - 1),
        "--phone": phone.tracks,
    } as React.CSSProperties;
    const onColumns = "col-span-full grid grid-cols-subgrid";
    const cell = (i: number) =>
        cn(
            "min-w-0 px-2 first:pl-3 last:pr-3 sm:px-2.5",
            numeric.has(i) && listTable.numeric,
            // A folded column is drawn only at the desk.
            phone.folded.includes(i) && "max-sm:hidden",
        );
    const foldedLine = (row: readonly string[]) =>
        phone.folded
            .map((i) =>
                !row[i]
                    ? ""
                    : numeric.has(i)
                      ? `${card.columns[i]} ${row[i]}`
                      : row[i],
            )
            .filter(Boolean)
            .join(" · ");
    return (
        <section className="flex flex-col gap-2">
            <ListTable className="rounded-[14px]">
                <div
                    role="table"
                    aria-label={card.title}
                    style={cols}
                    className="grid grid-cols-[var(--phone)] text-[13px] sm:grid-cols-[minmax(max-content,1.3fr)_repeat(var(--cols),minmax(0,1fr))]"
                >
                    <ListTableHead
                        role="row"
                        className={cn(onColumns, "px-0 py-0")}
                    >
                        {card.columns.map((c, i) => (
                            <span
                                key={c}
                                role="columnheader"
                                className={cn(cell(i), "truncate")}
                            >
                                {c}
                            </span>
                        ))}
                    </ListTableHead>
                    <div role="rowgroup" className="contents">
                        {card.rows.map((row, r) => {
                            const folded = foldedLine(row);
                            const href = rowHref(r);
                            return (
                                <div
                                    key={r}
                                    role="row"
                                    className={cn(
                                        listTable.row,
                                        onColumns,
                                        "items-center px-0 py-2",
                                    )}
                                >
                                    {row.map((value, i) => (
                                        <span
                                            key={i}
                                            role="cell"
                                            title={value}
                                            className={cn(
                                                cell(i),
                                                i === 0 && "font-medium",
                                            )}
                                        >
                                            {/* One line a value: a long name is cut, never wrapped to three. */}
                                            {/* The first cell carries the row's link, as DataView's rows. */}
                                            {i === 0 && href ? (
                                                <Link
                                                    href={href}
                                                    className="block truncate rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                                                >
                                                    {value}
                                                </Link>
                                            ) : (
                                                <span className="block truncate">
                                                    {value}
                                                </span>
                                            )}
                                            {i === phone.host && folded ? (
                                                <span className="block truncate text-[12px] font-normal text-muted-foreground sm:hidden">
                                                    {folded}
                                                </span>
                                            ) : null}
                                        </span>
                                    ))}
                                </div>
                            );
                        })}
                    </div>
                </div>
            </ListTable>
            <Foot more={card.more} target={card.link} link={Link} />
        </section>
    );
}
