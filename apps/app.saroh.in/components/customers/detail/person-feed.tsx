"use client";

import { Button } from "@saroh/ui/button";
import { FailedState } from "@saroh/ui/data-state";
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
import type { RefObject } from "react";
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
    first,
    canWrite,
    noteRef,
    now,
}: {
    contactId: string;
    first: string;
    canWrite: boolean;
    noteRef: RefObject<HTMLTextAreaElement | null>;
    now: Date;
}) {
    const orgId = useOrgId();
    const [befores, setBefores] = useState<(string | undefined)[]>([undefined]);
    const pages = useQueries({
        queries: befores.map((before) =>
            customerTimelineRead.options(orgId, {
                customerId: contactId,
                ...(before ? { before } : {}),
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
    const empty = rows.length === 0 && !head.comingUp?.length && !next;

    return (
        <div className="min-w-0">
            {canWrite ? (
                <NoteBox contactId={contactId} noteRef={noteRef} />
            ) : null}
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
                <div
                    data-ph-unmask=""
                    className="rounded-xl border border-dashed border-border px-4 py-6 text-center"
                >
                    <p className="font-medium">Nothing here yet</p>
                    <p className="mt-1 text-[13px] text-muted-foreground">
                        Their bookings, visits, orders and payments show here as
                        they happen.
                    </p>
                </div>
            ) : null}
            {/* Kept on the phone feed, dropped from the desk's: the panel
                there has it (FD-VG9-3A-Side). */}
            {head.comingUp?.length ? (
                <Day
                    label="Coming up"
                    count={head.comingUp.length}
                    className="lg:hidden"
                >
                    {head.comingUp.map((r) => (
                        <Row key={r.id} row={r} zone={zone} first={first} />
                    ))}
                </Day>
            ) : null}
            {byDay(rows, zone, now).map((g) => (
                <Day key={g.key} label={g.label}>
                    {g.rows.map((r) => (
                        <Row
                            key={r.id}
                            row={r}
                            zone={zone}
                            first={first}
                            contactId={contactId}
                        />
                    ))}
                </Day>
            ))}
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
    count,
    className,
    children,
}: {
    label: string;
    count?: number;
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <section aria-label={label} className={cn("mb-4", className)}>
            <h3
                data-ph-unmask=""
                className="mb-1.5 flex items-center gap-2 text-[12.5px] font-semibold text-muted-foreground"
            >
                {label}
                {count ? (
                    <span className="rounded-full bg-muted px-1.5 text-[11px]">
                        {count}
                    </span>
                ) : null}
            </h3>
            <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                {children}
            </ul>
        </section>
    );
}

function Row({
    row,
    zone,
    contactId,
}: {
    row: TimelineRow;
    zone: string;
    first: string;
    contactId?: string;
}) {
    const Icon = row.ref.type === "invoice" ? CreditCard : ICON[row.kind];
    const href = hrefOf(row);
    const body = (
        <>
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
                    {row.how}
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
        "flex min-h-14 items-start gap-3 px-3.5 py-2.5 transition-colors duration-fast";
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
