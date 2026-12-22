"use client";

import { Button } from "@saroh/ui/button";
import { EmptyState, FailedState } from "@saroh/ui/data-state";
import { IntentLink } from "@saroh/ui/intent-link";
import { cn } from "@saroh/ui/lib/utils";
import { Notice } from "@saroh/ui/notice";
import { Skeleton } from "@saroh/ui/skeleton";
import { Textarea } from "@saroh/ui/textarea";
import { showError, showUndo } from "@saroh/ui/toast";
import { useQueries } from "@tanstack/react-query";
import {
    CalendarDays,
    ClipboardList,
    CreditCard,
    Dumbbell,
    ReceiptText,
    ShoppingBag,
    StickyNote,
} from "lucide-react";
import type { ReactNode, RefObject } from "react";
import { useState } from "react";

import { StatusBadge } from "@/components/shared/lists/status-badge";
import { runAction } from "@/lib/api/run-action";
import {
    addNoteAction,
    deleteNoteAction,
} from "@/lib/customer-workspace/actions";
import type {
    TimelineKind,
    TimelineRow,
} from "@/lib/customer-workspace/contact-timeline";
import { byDay, failedLine } from "@/lib/customer-workspace/contact-timeline";
import { customerTimelineRead } from "@/lib/customers/queries";
import { useCustomerSave } from "@/lib/customers/use-customers";
import { formatTime } from "@/lib/format/datetime";
import { useOrgId } from "@/lib/query/org";

const ICON: Record<TimelineKind, typeof CalendarDays> = {
    visits: Dumbbell,
    bookings: CalendarDays,
    memberships: ClipboardList,
    orders: ShoppingBag,
    invoices: ReceiptText,
    notes: StickyNote,
};

const TONE = {
    good: "success",
    bad: "error",
    due: "warning",
    plain: "neutral",
} as const;

/** Where a row's record opens: its own page, the sheet each one has there. */
function hrefOf(row: TimelineRow): string | null {
    switch (row.ref.type) {
        case "order":
            return `/commerce/orders/${row.ref.id}`;
        case "invoice":
            return `/billing/invoices/${row.ref.id}`;
        case "subscription":
            return `/billing/subscriptions/${row.ref.id}`;
        case "booking":
            return `/bookings/${row.ref.id}`;
        default:
            return null;
    }
}

const NOTE_MAX = 500;

/**
 * One customer page's timeline (DEC-316, FD-VG9-2A-Feed): the note box,
 * Coming up (on the phone; the desk has it in the side panel), then a
 * heading per day, a month a page, with Show earlier. A source that failed
 * says one line and the rest stand; the whole read failing says so with
 * Try again while the rest of the page works.
 */
export function PersonFeed({
    contactId,
    canWrite,
    noteRef,
    now,
    kind = null,
    seeAll = null,
}: {
    contactId: string;
    canWrite: boolean;
    noteRef: RefObject<HTMLTextAreaElement | null>;
    now: Date;
    /** A chip's kind: only its rows; null for All. */
    kind?: TimelineKind | null;
    /** The chip's "See all" links, over its rows. */
    seeAll?: ReactNode;
}) {
    const orgId = useOrgId();
    const [befores, setBefores] = useState<(string | undefined)[]>([undefined]);
    const pages = useQueries({
        queries: befores.map((before) =>
            customerTimelineRead.options(orgId, {
                customerId: contactId,
                ...(before ? { before } : {}),
                ...(kind ? { kinds: kind } : {}),
            }),
        ),
    });
    const firstPage = pages[0];
    const last = pages.at(-1) ?? firstPage;

    if (firstPage.isPending) return <FeedSkeleton />;
    if (firstPage.isError) {
        return (
            <FailedState
                size="inline"
                title="Couldn't load their timeline. The rest of the page is up to date."
                onRetry={() => void firstPage.refetch()}
                retrying={firstPage.isFetching}
            />
        );
    }
    const head = firstPage.data;
    const zone = head.timezone;
    const rows = pages.flatMap((p) => p.data?.rows ?? []);
    const failed = failedLine(
        Array.from(new Set(pages.flatMap((p) => p.data?.failed ?? []))),
    );
    const next = last.data?.next ?? null;
    const comingUp = (head.comingUp ?? []).filter(
        (r) => !kind || r.kind === kind,
    );
    const empty = rows.length === 0 && !comingUp.length && !next;

    return (
        <div className="min-w-0">
            {canWrite ? (
                <NoteBox contactId={contactId} noteRef={noteRef} />
            ) : null}
            {seeAll}
            {failed ? (
                <Notice
                    tone="neutral"
                    role="status"
                    data-ph-unmask=""
                    className="mb-3"
                >
                    {failed}{" "}
                    <Button
                        variant="link"
                        size="inline"
                        onClick={() => pages.forEach((p) => void p.refetch())}
                    >
                        Try again
                    </Button>
                </Notice>
            ) : null}
            {empty ? (
                <EmptyState
                    size="panel"
                    title="Nothing here yet"
                    description="Their bookings, visits, orders and payments show here as they happen."
                />
            ) : (
                // One card: Coming up first, then a heading per day
                // (FD-VG9-2A-Feed).
                <div className="rounded-xl border border-border bg-card px-3.5 py-2 sm:px-4">
                    {comingUp.length ? (
                        <Day label="Coming up" lead>
                            {byDay(comingUp, zone, now).map((g) => (
                                <DayRows
                                    key={g.key}
                                    label={g.label}
                                    rows={g.rows}
                                    zone={zone}
                                    upcoming
                                />
                            ))}
                        </Day>
                    ) : null}
                    {byDay(rows, zone, now).map((g) => (
                        <Day key={g.key} label={g.label}>
                            <DayRows
                                rows={g.rows}
                                zone={zone}
                                contactId={contactId}
                            />
                        </Day>
                    ))}
                </div>
            )}
            {last.isPending ? <FeedSkeleton /> : null}
            {last.isError ? (
                <FailedState
                    size="inline"
                    title="Couldn't load the earlier month."
                    onRetry={() => void last.refetch()}
                />
            ) : null}
            {next && !last.isPending ? (
                <Button
                    variant="outline"
                    className="mt-2 h-11 w-full"
                    onClick={() => setBefores((b) => [...b, next])}
                >
                    Show earlier
                </Button>
            ) : !empty && !last.isPending ? (
                <p
                    data-ph-unmask=""
                    className="mt-3 text-center text-[13px] text-muted-foreground"
                >
                    That&rsquo;s everything since they joined.
                </p>
            ) : null}
        </div>
    );
}

function Day({
    label,
    lead = false,
    children,
}: {
    label: string;
    /** Coming up: its day headings sit under it. */
    lead?: boolean;
    children: React.ReactNode;
}) {
    return (
        <section aria-label={label} className="py-2">
            <h3
                data-ph-unmask=""
                className={cn(
                    "flex items-center gap-3 text-[12.5px] font-semibold after:h-px after:flex-1 after:bg-border",
                    lead ? "text-foreground" : "text-muted-foreground",
                )}
            >
                {label}
            </h3>
            {children}
        </section>
    );
}

/** A day's rows; under Coming up, with the day as a small heading. */
function DayRows({
    label,
    rows,
    zone,
    contactId,
    upcoming = false,
}: {
    label?: string;
    rows: TimelineRow[];
    zone: string;
    contactId?: string;
    upcoming?: boolean;
}) {
    return (
        <>
            {label ? (
                <p
                    data-ph-unmask=""
                    className="mt-2 text-[12.5px] font-semibold text-muted-foreground"
                >
                    {label}
                </p>
            ) : null}
            <ul>
                {rows.map((r) => (
                    <Row
                        key={r.id}
                        row={r}
                        zone={zone}
                        contactId={contactId}
                        upcoming={upcoming}
                    />
                ))}
            </ul>
        </>
    );
}

/**
 * The time column on the desk: an invoice coming up says Due, a renewal
 * nothing; the rest their time, which then leaves the row's second line.
 */
function whenOf(row: TimelineRow, zone: string, upcoming: boolean) {
    if (upcoming && row.ref.type === "invoice") return "Due";
    if (upcoming && row.ref.type === "subscription") return "";
    return formatTime(row.at, zone);
}

function Row({
    row,
    zone,
    contactId,
    upcoming = false,
}: {
    row: TimelineRow;
    zone: string;
    contactId?: string;
    upcoming?: boolean;
}) {
    const Icon = row.ref.type === "invoice" ? CreditCard : ICON[row.kind];
    const href = hrefOf(row);
    const when = whenOf(row, zone, upcoming);
    const lead = `${when} · `;
    const rest =
        when && row.how.startsWith(lead) ? row.how.slice(lead.length) : null;
    const body = (
        <>
            <span
                data-ph-unmask=""
                className="hidden w-[60px] shrink-0 pt-1.5 text-[12.5px] text-muted-foreground sm:block"
            >
                {when}
            </span>
            <span
                aria-hidden
                className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-muted"
            >
                <Icon className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
                <span
                    data-ph-mask=""
                    className="block text-[13.5px] font-medium [overflow-wrap:anywhere]"
                >
                    {row.title}
                </span>
                <span
                    data-ph-mask=""
                    className="mt-0.5 block text-[12.5px] text-muted-foreground"
                >
                    {rest !== null ? (
                        <>
                            <span className="sm:hidden">{lead}</span>
                            {rest}
                        </>
                    ) : (
                        row.how
                    )}
                </span>
            </span>
            {row.result ? (
                <StatusBadge tone={TONE[row.tone]} data-ph-unmask="">
                    {row.result}
                </StatusBadge>
            ) : null}
        </>
    );
    const cls =
        "-mx-2 flex min-h-14 items-start gap-3 rounded-lg px-2 py-2.5 transition-colors duration-fast";
    return (
        <li data-zone={zone}>
            {href ? (
                <IntentLink
                    href={href}
                    className={cn(
                        cls,
                        "hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring active:bg-accent-active",
                    )}
                >
                    {body}
                </IntentLink>
            ) : (
                <div className={cls}>
                    {body}
                    {row.mine && contactId ? (
                        <DeleteNote contactId={contactId} row={row} />
                    ) : null}
                </div>
            )}
        </li>
    );
}

/** Your own note: Delete, with Undo (no confirm: Undo is enough). */
function DeleteNote({
    contactId,
    row,
}: {
    contactId: string;
    row: TimelineRow;
}) {
    const { orgId, saved } = useCustomerSave();
    const body = row.title.replace(/^“|”$/g, "");
    async function remove() {
        const res = await deleteNoteAction(contactId, row.ref.id, orgId);
        if (!res.ok) return showError(res.error);
        void saved();
        showUndo("Note deleted.", async () => {
            const back = await addNoteAction(contactId, { body }, orgId);
            if (back.ok) await saved();
            return back;
        });
    }
    return (
        <Button
            variant="ghost"
            size="sm"
            className="self-center"
            onClick={() => void remove()}
        >
            Delete
        </Button>
    );
}

/**
 * "Add a note for the team…": grows on focus, saves with Ctrl or Cmd +
 * Enter, lands in the feed with Undo. A failed save keeps the words.
 */
function NoteBox({
    contactId,
    noteRef,
}: {
    contactId: string;
    noteRef: RefObject<HTMLTextAreaElement | null>;
}) {
    const { orgId, saved } = useCustomerSave();
    const [text, setText] = useState("");
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);
    const words = text.trim();

    async function save() {
        if (!words || words.length > NOTE_MAX) return;
        const res = await runAction(
            () => addNoteAction(contactId, { body: words }, orgId),
            { setBusy },
        );
        if (!res) return;
        if (!res.ok) {
            setFailed(true);
            return;
        }
        setFailed(false);
        setText("");
        setOpen(false);
        void saved();
        const id = res.data.id;
        if (!id) return;
        showUndo("Note saved.", async () => {
            const back = await deleteNoteAction(contactId, id, orgId);
            if (back.ok) await saved();
            return back;
        });
    }

    return (
        <div className="mb-4 rounded-xl border border-border bg-card p-2.5">
            <Textarea
                ref={noteRef}
                aria-label="Add a note for the team"
                placeholder="Add a note for the team…"
                value={text}
                rows={open ? 3 : 1}
                maxLength={NOTE_MAX}
                onFocus={() => setOpen(true)}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                        e.preventDefault();
                        void save();
                    }
                }}
                className="min-h-0 resize-none border-0 shadow-none focus-visible:ring-0"
            />
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <p
                    data-ph-unmask=""
                    role={failed ? "alert" : undefined}
                    className={cn(
                        "min-w-0 flex-1 text-[12px]",
                        failed ? "text-destructive" : "text-muted-foreground",
                    )}
                >
                    {failed
                        ? "Couldn't save the note. Your words are still here."
                        : open
                          ? "Only staff see notes. Ctrl or Cmd + Enter saves."
                          : "Only staff see notes"}
                </p>
                {open ? (
                    <>
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                                setText("");
                                setOpen(false);
                                setFailed(false);
                            }}
                        >
                            Cancel
                        </Button>
                        <Button
                            size="sm"
                            disabled={!words || busy}
                            onClick={() => void save()}
                        >
                            {failed ? "Try again" : "Save note"}
                        </Button>
                    </>
                ) : null}
            </div>
        </div>
    );
}

function FeedSkeleton() {
    return (
        <div aria-hidden className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-14 w-full" />
        </div>
    );
}
