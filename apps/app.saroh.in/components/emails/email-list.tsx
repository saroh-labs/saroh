"use client";

import { Button } from "@saroh/ui/button";
import { FailedState } from "@saroh/ui/data-state";
import { EmptyState } from "@saroh/ui/empty-state";
import { IntentLink } from "@saroh/ui/intent-link";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { cn } from "@saroh/ui/lib/utils";
import { ListSearch } from "@saroh/ui/list-search";
import { ListTableHead, listTable } from "@saroh/ui/list-table";
import { ListFilter, ListToolbar } from "@saroh/ui/list-toolbar";
import { Switch } from "@saroh/ui/switch";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";

import { ViewerDate } from "@/components/shared/dates/viewer-date";
import { PageLoading } from "@/components/shared/page/page-loading";
import { CUSTOMER_EMAILS_READ_ONLY } from "@/lib/communications/customer-emails";
import type { ListQuery, OnFilter } from "@/lib/emails/list";
import {
    ALL_QUERY,
    countLine,
    editors,
    filterGroups,
    mayFlip,
    narrowed,
    phoneWordingLine,
    subjectParts,
    wordingWords,
} from "@/lib/emails/list";
import { SIGN_IN_BY_SAROH } from "@/lib/emails/preview";
import type { EmailRow, EmailList as List } from "@/lib/emails/queries";
import { useEmailList } from "@/lib/emails/use-emails";

import { EmailRowMenu, editorHref } from "./email-row-menu";
import { SubjectLine } from "./subject-line";
import { useEmailSwitch } from "./use-email-switch";

/** Desk columns: Email, Goes when, On, Wording, Last sent, Last edited, ⋯. */
const COLS =
    "grid grid-cols-[minmax(0,2fr)_minmax(0,2fr)_76px_64px_minmax(0,0.8fr)_minmax(0,0.9fr)_36px] items-center gap-3";

/**
 * Emails › Emails to customers (list E, DEC-303): every email the
 * business's customers get, grouped by what the customer is doing. The
 * desk shows a card per group with the table's columns inside; a phone
 * shows group labels over inset lists, one control a row, and a row opens
 * the one-email screen. The frame is drawn at once; the rows come with the
 * list's read.
 */
export function EmailListScreen() {
    const list = useEmailList();
    if (list.data) return <EmailListView list={list.data} />;
    if (list.isError) {
        return (
            <FailedState
                data-ph-unmask=""
                size="panel"
                title={couldntLoad("your emails")}
                onRetry={() => void list.refetch()}
                retrying={list.isFetching}
            />
        );
    }
    return (
        <PageLoading
            shape="rows"
            width="full"
            bare
            rows={8}
            label="Loading your emails"
        />
    );
}

export function EmailListView({ list }: { list: List }) {
    const [query, setQuery] = useState<ListQuery>(ALL_QUERY);
    const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
    const switches = useEmailSwitch();
    const shown = filterGroups(list.groups, query);
    const people = editors(list.groups);
    const allClosed = list.groups.every((g) => closed.has(g.label));
    const set = (patch: Partial<ListQuery>) =>
        setQuery((q) => ({ ...q, ...patch }));
    const toggle = (label: string) =>
        setClosed((c) => {
            const next = new Set(c);
            if (next.has(label)) next.delete(label);
            else next.add(label);
            return next;
        });

    const control = (row: EmailRow, size: "sm" | "default") =>
        row.switch ? (
            <Switch
                size={size}
                aria-label={`${row.label} on`}
                checked={switches.shownOn(row)}
                disabled={!mayFlip(row, list.canChange) || switches.saving(row)}
                onCheckedChange={(on) => void switches.flip(row, on)}
            />
        ) : (
            <span data-ph-unmask="" className="text-sm text-muted-foreground">
                Always on
            </span>
        );

    return (
        <div className="flex min-w-0 flex-col gap-4">
            <p
                data-ph-unmask=""
                className="hidden max-w-prose text-sm text-muted-foreground min-[760px]:block"
            >
                Every email Saroh sends your customers, by what they&apos;re
                doing. Open one to change its words, or switch one off and it
                stops going.
            </p>
            {!list.canChange ? (
                <p className="text-sm text-muted-foreground">
                    {CUSTOMER_EMAILS_READ_ONLY}
                </p>
            ) : null}

            <ListToolbar
                search={
                    <ListSearch
                        placeholder="Find an email"
                        onSearch={(q) => set({ q })}
                    />
                }
                filters={
                    <div className="hidden flex-wrap gap-2 min-[760px]:flex">
                        <ListFilter<OnFilter>
                            label="On or off"
                            value={query.on}
                            onValueChange={(on) => set({ on })}
                            options={[
                                { value: "all", label: "All switches" },
                                { value: "on", label: "On" },
                                { value: "off", label: "Off" },
                                { value: "always", label: "Always on" },
                            ]}
                        />
                        <ListFilter<string>
                            label="Edited by"
                            value={query.by}
                            onValueChange={(by) => set({ by })}
                            options={[
                                { value: "all", label: "All editors" },
                                { value: "saroh", label: "Saroh's wording" },
                                ...people.map((p) => ({
                                    value: p,
                                    label: `Edited by ${p}`,
                                })),
                            ]}
                        />
                        <Button
                            type="button"
                            variant="outline"
                            aria-pressed={allClosed}
                            onClick={() =>
                                setClosed(
                                    allClosed
                                        ? new Set()
                                        : new Set(
                                              list.groups.map((g) => g.label),
                                          ),
                                )
                            }
                        >
                            {allClosed ? "Expand all" : "Collapse all"}
                        </Button>
                    </div>
                }
                onClear={
                    narrowed(query) ? () => setQuery(ALL_QUERY) : undefined
                }
                count={
                    <span className="hidden min-[760px]:inline">
                        {countLine(list.groups, shown)}
                    </span>
                }
            />

            {list.groups.length === 0 ? (
                <EmptyState
                    size="inline"
                    title="No emails yet"
                    description="Emails come with the modules you use: turn on Bookings, Orders or Invoices in Settings › Modules."
                />
            ) : shown.length === 0 ? (
                <EmptyState
                    size="inline"
                    title="No email matches"
                    description="Try another word, or clear the filters."
                />
            ) : null}

            {/* Desk: a card per group with the table's columns. */}
            <div className="hidden flex-col gap-3 min-[760px]:flex">
                {shown.length > 0 ? (
                    <ListTableHead
                        className={cn(COLS, "border-0 bg-transparent")}
                    >
                        <span data-ph-unmask="">Email</span>
                        <span data-ph-unmask="">Goes when</span>
                        <span data-ph-unmask="">On</span>
                        <span data-ph-unmask="">Wording</span>
                        <span data-ph-unmask="">Last sent</span>
                        <span data-ph-unmask="">Last edited</span>
                        <span />
                    </ListTableHead>
                ) : null}
                {shown.map((group) => {
                    const open = !closed.has(group.label);
                    const id = `emails-${group.label.replace(/\W+/g, "-")}`;
                    return (
                        <section
                            key={group.label}
                            aria-label={group.label}
                            className="overflow-hidden rounded-lg border border-border bg-card"
                        >
                            <Button
                                type="button"
                                variant="ghost"
                                aria-expanded={open}
                                aria-controls={id}
                                onClick={() => toggle(group.label)}
                                className={cn(
                                    "flex h-auto w-full justify-between rounded-none bg-card px-[14px] py-2.5 text-left text-sm hover:bg-muted",
                                    open && "border-b border-border",
                                )}
                            >
                                <span className="flex items-center gap-2 text-sm font-semibold">
                                    {group.label}
                                    <span className="text-xs font-normal tabular-nums text-muted-foreground">
                                        {group.rows.length}
                                    </span>
                                </span>
                                {open ? (
                                    <ChevronDown aria-hidden />
                                ) : (
                                    <ChevronRight aria-hidden />
                                )}
                            </Button>
                            {open ? (
                                <ul id={id} aria-label={group.label}>
                                    {group.rows.map((row) => (
                                        <li
                                            key={row.key}
                                            data-email-row={row.key}
                                            className={cn(listTable.row, COLS)}
                                        >
                                            <div className="min-w-0">
                                                <IntentLink
                                                    href={
                                                        row.editable
                                                            ? editorHref(
                                                                  row.key,
                                                              )
                                                            : `/emails/${encodeURIComponent(row.key)}`
                                                    }
                                                    className="rounded-sm text-sm font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                                >
                                                    {row.label}
                                                </IntentLink>
                                                {row.sentBy === "saroh" ? (
                                                    <p
                                                        data-ph-unmask=""
                                                        className="text-xs text-muted-foreground"
                                                    >
                                                        {SIGN_IN_BY_SAROH}
                                                    </p>
                                                ) : null}
                                                {row.subject ? (
                                                    <SubjectLine
                                                        className="block truncate text-xs text-muted-foreground"
                                                        parts={subjectParts(
                                                            row.subject,
                                                        )}
                                                    />
                                                ) : null}
                                            </div>
                                            <span className="text-[13.5px] leading-snug">
                                                {row.goesWhen}
                                            </span>
                                            <span>{control(row, "sm")}</span>
                                            <span
                                                className={cn(
                                                    "text-sm",
                                                    row.wording === "edited"
                                                        ? "font-medium"
                                                        : "text-muted-foreground",
                                                )}
                                            >
                                                {wordingWords(row)}
                                            </span>
                                            <LastSent row={row} />
                                            <LastEdited row={row} />
                                            <EmailRowMenu
                                                row={row}
                                                canChange={list.canChange}
                                            />
                                        </li>
                                    ))}
                                </ul>
                            ) : null}
                        </section>
                    );
                })}
            </div>

            {/* Phone: group labels over inset lists, one control a row. */}
            <div className="flex flex-col gap-4 min-[760px]:hidden">
                {shown.map((group) => (
                    <section key={group.label} aria-label={group.label}>
                        <h2 className="label px-1 pb-1.5">{group.label}</h2>
                        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
                            {group.rows.map((row) => {
                                const line = phoneWordingLine(row);
                                const href = `/emails/${encodeURIComponent(row.key)}`;
                                return (
                                    <li
                                        key={row.key}
                                        className="flex min-h-12 items-center gap-3 px-4"
                                    >
                                        <IntentLink
                                            href={href}
                                            className="min-w-0 flex-1 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                        >
                                            <span className="block font-medium">
                                                {row.label}
                                            </span>
                                            {line ? (
                                                <span className="block text-xs text-warning-subtle-foreground">
                                                    {line}
                                                </span>
                                            ) : null}
                                        </IntentLink>
                                        {row.switch ? (
                                            control(row, "default")
                                        ) : (
                                            <IntentLink
                                                href={href}
                                                tabIndex={-1}
                                                className="flex items-center gap-1 text-sm text-muted-foreground"
                                            >
                                                Always on
                                                <ChevronRight
                                                    aria-hidden
                                                    className="size-4"
                                                />
                                            </IntentLink>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                ))}
                <p data-ph-unmask="" className="text-xs text-muted-foreground">
                    Tap an email to see it, test it or edit its words. Only
                    emails for the modules you use are listed.
                </p>
            </div>
        </div>
    );
}

/** When it last went to a customer (sign-in codes keep no record). */
function LastSent({ row }: { row: EmailRow }) {
    if (!row.lastSentAt) {
        return (
            <span data-ph-unmask="" className="text-sm text-muted-foreground">
                {row.key === "SIGN_IN_CODE" ? "Not logged" : "Not yet"}
            </span>
        );
    }
    return (
        <span className="min-w-0 truncate text-sm">
            <ViewerDate iso={row.lastSentAt} variant="recent" />
        </span>
    );
}

function LastEdited({ row }: { row: EmailRow }) {
    if (!row.lastEditedAt) {
        return (
            <span data-ph-unmask="" className="text-sm text-muted-foreground">
                Never
            </span>
        );
    }
    return (
        <span className="min-w-0 truncate text-sm">
            {row.lastEditedBy ? (
                <span data-ph-mask="">{`${row.lastEditedBy} · `}</span>
            ) : null}
            <ViewerDate iso={row.lastEditedAt} />
        </span>
    );
}
