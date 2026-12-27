"use client";

import { Button } from "@saroh/ui/button";
import { RadioCards } from "@saroh/ui/choice-group";
import { EmptyState } from "@saroh/ui/data-state";
import { FormSheet, FormSheetBody, FormSheetFoot } from "@saroh/ui/form-sheet";
import { IntentLink } from "@saroh/ui/intent-link";
import { absentText } from "@saroh/ui/lib/absent";
import { ProgressBar } from "@saroh/ui/progress-bar";
import { Skeleton } from "@saroh/ui/skeleton";
import { showError, showSuccess, showUndo } from "@saroh/ui/toast";
import { Tip } from "@saroh/ui/tooltip";
import { useQuery } from "@tanstack/react-query";
import type { LucideIcon } from "lucide-react";
import {
    Banknote,
    CalendarDays,
    Check,
    ChevronRight,
    MessageCircle,
    Plus,
    ReceiptText,
    Repeat,
    ShoppingBag,
    StickyNote,
    Ticket,
} from "lucide-react";
import type { ReactNode, RefObject } from "react";
import { useEffect, useState } from "react";

import { CheckSomeoneIn } from "@/components/bookings/check-in/check-someone-in";
import { VisitsCard } from "@/components/bookings/check-in/visits-card";
import { RecordPaymentSheet } from "@/components/invoices/payments/record-payment-sheet";
import { QuickLook } from "@/components/shared/forms/quick-look";
import { StatusBadge } from "@/components/shared/lists/status-badge";
import { runAction } from "@/lib/api/run-action";
import { useContactVisits } from "@/lib/check-in/use-check-in";
import type {
    CustomerDetail,
    DetailInvoice,
    DetailPack,
    DetailSubscription,
} from "@/lib/customer-workspace/detail";
import type { ChipKey, SheetKey } from "@/lib/customer-workspace/person-chips";
import {
    PANEL_CHIPS,
    SEE_ALL,
    chipsFor,
} from "@/lib/customer-workspace/person-chips";
import type { GlanceKey } from "@/lib/customer-workspace/person-glance";
import {
    glanceRows,
    subWord,
    waitsFor,
} from "@/lib/customer-workspace/person-glance";
import type { VisitsRead } from "@/lib/customer-workspace/person-strip";
import { stripFor, stripMissing } from "@/lib/customer-workspace/person-strip";
import type { Tab } from "@/lib/customer-workspace/view";
import { isPayable, leftToPay } from "@/lib/customer-workspace/view";
import { customerTimelineRead } from "@/lib/customers/queries";
import { useCustomerSave } from "@/lib/customers/use-customers";
import { formatDate, formatTime } from "@/lib/format/datetime";
import { formatMoneyMajor } from "@/lib/format/money";
import { remindWithLink } from "@/lib/invoices/link-actions";
import { sendOutcome } from "@/lib/invoices/send";
import { useOrgId } from "@/lib/query/org";
import {
    pauseSubscription,
    renewQuote,
    renewSubscription,
    resumeSubscription,
} from "@/lib/subscriptions/actions";
import { pauseOptions } from "@/lib/subscriptions/pause";
import type { RenewQuote } from "@/lib/subscriptions/service";

import { Chips } from "./header";
import { NoteBox, PersonFeed } from "./person-feed";

/** Staff's one line on each money action (VG9-3 Checks). */
export const PAY_OFF = "Only an owner or admin can take payments.";
export const NOTE_OFF = "Your role can't add notes.";
export const SUB_OFF = "Only an owner or admin can renew or pause.";

const CARD = "rounded-xl border border-border bg-card px-4 py-3.5";

const isPanelChip = (c: ChipKey): c is (typeof PANEL_CHIPS)[number] =>
    (PANEL_CHIPS as readonly string[]).includes(c);

export interface PersonActs {
    /** Book for them: New booking with them chosen; null when not offered. */
    bookHref: string | null;
    /** New order for them, for a business that sells. */
    orderHref: string | null;
    /** `invoice:write`: Take payment, Send payment link. */
    canPay: boolean;
    /** `subscription:write`: Pause, Resume. */
    canSubs: boolean;
    /** Check-in is on and the viewer marks people present. */
    canCheckIn: boolean;
    /** Message: the thread is there for them; opens it in a side sheet. */
    onMessage: (() => void) | null;
    /** Their unread messages, on Message. */
    unread: number;
    /** Sell a membership, where they have none (the page's Subscribe). */
    sellMembership: ReactNode;
    /** Sell a pack (C7), where they may. */
    onSellPack: (() => void) | null;
}

/**
 * The page's actions (FD-VG9-1A-Header), top right on the desk: a business
 * that books gets Check in (filled, the primary), Book, Take payment,
 * Message; one that only sells gets New order (filled), Take payment,
 * Message, Add note. A business that books and sells keeps New order, as a
 * secondary beside Book. On a phone they are a row of equal tiles, icon
 * over the word. One a role can't use stays, greyed, with the reason.
 */
export function PersonActions({
    d,
    acts,
    removed,
    onNote,
}: {
    d: CustomerDetail;
    acts: PersonActs;
    removed: boolean;
    /** Puts them in the note box; null for a role that can't write one. */
    onNote: (() => void) | null;
}) {
    const [checking, setChecking] = useState(false);
    const [paying, setPaying] = useState(false);
    if (removed) {
        return (
            <p data-ph-unmask="" className="text-[13px] text-muted-foreground">
                Actions are hidden until they are restored.
            </p>
        );
    }
    const due = (d.invoices?.rows ?? []).filter(isPayable);
    const books = d.bookings !== undefined;
    const take = (
        <Action
            key="pay"
            label="Take payment"
            icon={Banknote}
            off={!acts.canPay ? PAY_OFF : null}
            onClick={() => setPaying(true)}
        />
    );
    const message = (
        <Action
            key="msg"
            label="Message"
            icon={MessageCircle}
            count={acts.unread}
            off={acts.onMessage ? null : "They have no messages to open yet."}
            onClick={() => acts.onMessage?.()}
        />
    );
    const items = books
        ? [
              <Action
                  key="in"
                  label="Check in"
                  icon={Check}
                  primary
                  off={
                      acts.canCheckIn
                          ? null
                          : "Only someone who marks people present can check them in."
                  }
                  onClick={() => setChecking(true)}
              />,
              <Action
                  key="book"
                  label="Book"
                  icon={CalendarDays}
                  href={acts.bookHref}
              />,
              // A business that books and sells keeps New order (no capability lost).
              ...(acts.orderHref
                  ? [
                        <Action
                            key="order"
                            label="New order"
                            icon={ShoppingBag}
                            href={acts.orderHref}
                            // Four tiles on a phone, as FD-VG9-1A draws; New order is in More there.
                            deskOnly
                        />,
                    ]
                  : []),
              take,
              message,
          ]
        : [
              <Action
                  key="order"
                  label="New order"
                  icon={ShoppingBag}
                  primary
                  href={acts.orderHref}
              />,
              take,
              message,
              <Action
                  key="note"
                  label="Add note"
                  icon={StickyNote}
                  off={onNote ? null : NOTE_OFF}
                  onClick={() => onNote?.()}
              />,
          ];
    return (
        <>
            <div
                className="grid w-full gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center"
                style={{
                    gridTemplateColumns: `repeat(${books && acts.orderHref ? items.length - 1 : items.length}, minmax(0, 1fr))`,
                }}
            >
                {items}
            </div>
            {checking ? (
                <CheckSomeoneIn
                    open
                    contactId={d.contact.id}
                    onClose={() => setChecking(false)}
                    zone={d.timezone}
                />
            ) : null}
            <TakePayment
                open={paying}
                onClose={() => setPaying(false)}
                due={due}
                who={d.contact.name}
                newHref={`/billing/invoices/new?contactId=${encodeURIComponent(d.contact.id)}`}
            />
        </>
    );
}

function Action({
    label,
    icon: Icon,
    primary = false,
    deskOnly = false,
    count = 0,
    href = null,
    off = null,
    onClick,
}: {
    label: string;
    icon: LucideIcon;
    /** The filled one: Check in, or New order where nothing is booked. */
    primary?: boolean;
    /** Hidden on a phone, where it sits in More instead. */
    deskOnly?: boolean;
    /** Unread messages, on Message. */
    count?: number;
    href?: string | null;
    off?: string | null;
    onClick?: () => void;
}) {
    // A tile on the phone (icon over the word), a button on the desk.
    const cls =
        "relative h-auto min-h-16 w-full flex-col justify-start gap-1 whitespace-normal px-1 py-2.5 text-[12.5px] leading-tight sm:h-9 sm:min-h-0 sm:justify-center sm:py-0 sm:w-auto sm:flex-row sm:gap-1.5 sm:px-3 sm:text-[13px]" +
        (deskOnly ? " hidden sm:inline-flex" : "");
    const variant = primary ? "default" : "outline";
    const inner = (
        <>
            <Icon aria-hidden className="size-4 shrink-0" />
            {label}
            {count ? (
                <span className="rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">
                    {count}
                    <span data-ph-unmask="" className="sr-only">
                        {" "}
                        unread
                    </span>
                </span>
            ) : null}
        </>
    );
    if (href && !off) {
        return (
            <Button variant={variant} className={cls} asChild>
                <IntentLink href={href}>{inner}</IntentLink>
            </Button>
        );
    }
    const disabled = Boolean(off) || (!onClick && !href);
    return (
        <Tip label={off ?? undefined}>
            <Button
                variant={variant}
                className={cls}
                disabled={disabled}
                onClick={onClick}
            >
                {inner}
            </Button>
        </Tip>
    );
}

/**
 * Take payment: the one due invoice opens Record payment; with several,
 * pick which; with none, a new invoice for them.
 */
function TakePayment({
    open,
    onClose,
    due,
    who,
    newHref,
}: {
    open: boolean;
    onClose: () => void;
    due: DetailInvoice[];
    who: string;
    newHref: string;
}) {
    const [chosen, setChosen] = useState<string | null>(null);
    const id = chosen ?? (due.length === 1 ? due[0].id : null);
    if (!open) return null;
    if (id) {
        return (
            <RecordPaymentSheet
                open
                onOpenChange={(o) => {
                    if (!o) {
                        setChosen(null);
                        onClose();
                    }
                }}
                invoice={{ id, who }}
            />
        );
    }
    return (
        <FormSheet
            open
            bottomOnPhone
            dirty={false}
            onClose={onClose}
            title="Take payment"
            description={
                due.length
                    ? "Which invoice are they paying?"
                    : "Nothing is due. Make an invoice to take a payment."
            }
        >
            <FormSheetBody className="gap-2">
                {due.map((v) => (
                    <Button
                        data-ph-mask=""
                        key={v.id}
                        type="button"
                        variant="outline"
                        className="h-11 w-full justify-between"
                        onClick={() => setChosen(v.id)}
                    >
                        <span>{v.number ?? "Invoice"}</span>
                        <span>{leftToPay(v)}</span>
                    </Button>
                ))}
                {due.length === 0 ? (
                    <Button asChild className="h-11 w-full">
                        <IntentLink href={newHref}>New invoice</IntentLink>
                    </Button>
                ) : null}
            </FormSheetBody>
            <FormSheetFoot doneOnly doneLabel="Cancel" doneQuiet />
        </FormSheet>
    );
}

/** Their visits for the strip: the Visits card's own read, shared. */
function useStripVisits(d: CustomerDetail, on: boolean): VisitsRead {
    const read = useContactVisits(d.contact.id, false);
    if (!on) return null;
    if (read.isPending) return "loading";
    if (read.isError) return "failed";
    return read.data;
}

/**
 * The page's everything view (DEC-316): the strip, then on the desk the
 * chips and the one feed beside a side panel (Coming up, Unpaid, the
 * membership, packs, visits); on the phone the panel's cards first, then
 * the chips and the feed. A feed chip filters the feed and offers its full
 * list ("See all"); Leads, Enquiries, Courses and Reviews show their own
 * list in the feed's place.
 */
export function PersonAll({
    d,
    acts,
    visitsOn,
    canWrite,
    removed,
    noteRef,
    now,
    attention,
    tabs,
    chip,
    onChip,
    chipPanel,
    onSeeAll,
}: {
    d: CustomerDetail;
    acts: PersonActs;
    /** Check-in's visits read: Bookings on and the viewer reads it. */
    visitsOn: boolean;
    canWrite: boolean;
    removed: boolean;
    noteRef: RefObject<HTMLTextAreaElement | null>;
    now: Date;
    /** Needs attention's card, where it is read. */
    attention: ReactNode;
    /** The lists this viewer has (the old tabs), for the chips. */
    tabs: Tab[];
    chip: ChipKey;
    onChip: (key: ChipKey) => void;
    /** The list a panel chip (Leads, Enquiries, Courses, Reviews) shows. */
    chipPanel: ReactNode;
    /** Open a kind's full list in a sheet. */
    onSeeAll: (key: SheetKey) => void;
}) {
    const orgId = useOrgId();
    const head = useQuery(
        customerTimelineRead.options(orgId, { customerId: d.contact.id }),
    );
    const chips = chipsFor(head.data?.kinds ?? null, tabs, chip);
    const visits = useStripVisits(d, visitsOn);
    const tiles = stripFor(d, visits, now);
    const missing = visits === "loading" ? null : stripMissing(tiles);
    const panel = removed ? null : (
        <SidePanel d={d} acts={acts} visitsOn={visitsOn} now={now} />
    );
    const kind = chip === "all" || isPanelChip(chip) ? null : chip;
    const seeAll = kind ? (SEE_ALL[kind] ?? []) : [];
    return (
        <>
            <dl className="mb-1 grid grid-cols-3 gap-2">
                {tiles.map((t) => (
                    <div
                        key={t.key}
                        className="min-w-0 rounded-xl border border-border bg-card px-3 py-2.5 motion-safe:duration-base motion-safe:animate-in motion-safe:fade-in sm:px-4 sm:py-3"
                    >
                        <dt
                            data-ph-unmask=""
                            className="text-[12px] text-muted-foreground"
                        >
                            {t.label}
                        </dt>
                        <dd className="mt-0.5 font-display text-[15px] font-semibold [overflow-wrap:anywhere] sm:text-[20px]">
                            {visits === "loading" && t.value === null ? (
                                <Skeleton className="h-4 w-16" />
                            ) : (
                                (t.value ?? absentText())
                            )}
                        </dd>
                        {t.sub ? (
                            <dd className="truncate text-[12px] text-muted-foreground">
                                {t.sub}
                            </dd>
                        ) : null}
                    </div>
                ))}
            </dl>
            {missing ? (
                <p
                    role="status"
                    data-ph-unmask=""
                    className="mb-2 text-[12.5px] text-muted-foreground"
                >
                    {missing}
                </p>
            ) : null}
            <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
                <aside
                    aria-label="Coming up and money"
                    className="space-y-3 lg:order-2"
                >
                    {panel}
                    {attention}
                </aside>
                <div className="min-w-0 lg:order-1">
                    <Chips chips={chips} value={chip} onChange={onChip} />
                    {canWrite && !removed ? (
                        // Outside the feed, and only hidden by a panel
                        // chip: words half written outlive any chip.
                        <div hidden={isPanelChip(chip)}>
                            <NoteBox
                                contactId={d.contact.id}
                                noteRef={noteRef}
                            />
                        </div>
                    ) : null}
                    {isPanelChip(chip) ? (
                        chipPanel
                    ) : (
                        <PersonFeed
                            // A chip's feed is its own: Show earlier starts over.
                            key={chip}
                            contactId={d.contact.id}
                            now={now}
                            kind={kind}
                            seeAll={
                                seeAll.length ? (
                                    <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1">
                                        {seeAll.map((k) => (
                                            <Button
                                                key={k}
                                                variant="link"
                                                size="inline"
                                                onClick={() => onSeeAll(k)}
                                            >
                                                {SEE_ALL_WORDS[k]}
                                            </Button>
                                        ))}
                                    </div>
                                ) : null
                            }
                        />
                    )}
                </div>
            </div>
        </>
    );
}

/** The "See all" links' words: each opens the full list it names. */
export const SEE_ALL_WORDS: Record<SheetKey, string> = {
    bk: "See all bookings",
    sub: "See all memberships",
    pk: "See all packs",
    ord: "See all orders",
    inv: "See all invoices",
    notes: "See all notes",
    msg: "Messages",
};

function SidePanel({
    d,
    acts,
    visitsOn,
    now,
}: {
    d: CustomerDetail;
    acts: PersonActs;
    visitsOn: boolean;
    now: Date;
}) {
    const orgId = useOrgId();
    const zone = d.timezone;
    const head = useQuery(
        customerTimelineRead.options(orgId, { customerId: d.contact.id }),
    );
    const next = (head.data?.comingUp ?? []).filter(
        (r) => r.kind === "bookings",
    );
    const due = (d.invoices?.rows ?? []).filter(isPayable);
    const subs = d.subscriptions?.rows ?? [];
    const sub =
        subs.find((s) => s.status === "ACTIVE" || s.status === "PAUSED") ??
        subs.at(0) ??
        null;
    const packs = (d.packs?.rows ?? []).filter((p) => p.standing === "ACTIVE");
    const [open, setOpen] = useState<GlanceKey | null>(null);

    // Each card once; on the desk they stand in the column, on a phone each
    // is a glance row that opens it in a sheet (FD-VG9-3A-Side).
    const cards = new Map<GlanceKey, { title: string; node: ReactNode }>();
    if (d.bookings !== undefined) {
        cards.set("next", {
            title: "Coming up",
            node: (
                <section aria-label="Coming up" className={CARD}>
                    <CardHead title="Coming up">
                        {acts.bookHref ? (
                            <Button size="sm" variant="ghost" asChild>
                                <IntentLink href={acts.bookHref}>
                                    <Plus aria-hidden className="size-4" />
                                    Book
                                </IntentLink>
                            </Button>
                        ) : null}
                    </CardHead>
                    {head.isPending ? (
                        <Skeleton className="h-10 w-full" />
                    ) : head.isError ? (
                        <Retry
                            what="Coming up"
                            onRetry={() => void head.refetch()}
                        />
                    ) : next.length ? (
                        <ul className="space-y-1.5 text-[13px]">
                            {next.slice(0, 4).map((r) => (
                                <li key={r.id}>
                                    <span className="font-medium">
                                        {formatDate(r.at, zone, {
                                            now,
                                            weekday: "short",
                                        })}
                                        , {formatTime(r.at, zone)}
                                    </span>{" "}
                                    {r.title}
                                    {waitsFor(r) ? ` · ${waitsFor(r)}` : ""}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <EmptyState size="inline" title="Nothing booked" />
                    )}
                </section>
            ),
        });
    }
    if (d.subscriptions) {
        cards.set("sub", {
            title: sub ? sub.plan.name : "Membership",
            node: sub ? (
                <MembershipCard
                    sub={sub}
                    d={d}
                    canSubs={acts.canSubs}
                    canPay={acts.canPay}
                />
            ) : (
                <section aria-label="Membership" className={CARD}>
                    <CardHead title="No membership" />
                    {acts.sellMembership}
                </section>
            ),
        });
    }
    for (const p of packs) {
        cards.set(`pack:${p.id}`, {
            title: p.pack.name,
            node: <PackCard p={p} zone={zone} onSell={acts.onSellPack} />,
        });
    }
    // Nothing due: no card at all, never "All paid".
    if (due.length) {
        cards.set("due", {
            title: "Unpaid",
            node: <UnpaidCard due={due} d={d} canPay={acts.canPay} now={now} />,
        });
    }
    const rows = glanceRows(
        d,
        {
            next:
                d.bookings === undefined
                    ? undefined
                    : head.isPending
                      ? "loading"
                      : head.isError
                        ? "failed"
                        : next,
            sub,
            packs,
            due,
        },
        now,
    );
    // The desk's order: Coming up, Unpaid, the membership, packs.
    const deskOrder: GlanceKey[] = [
        "next",
        "due",
        "sub",
        ...packs.map((p) => `pack:${p.id}` as const),
    ];
    const shown = open ? cards.get(open) : undefined;

    return (
        <>
            {rows.length ? (
                <ul
                    aria-label="At a glance"
                    className="divide-y divide-border rounded-xl border border-border bg-card lg:hidden"
                >
                    {rows.map((r) => (
                        <li key={r.key}>
                            <button
                                type="button"
                                onClick={() => setOpen(r.key)}
                                className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors duration-fast hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring active:bg-accent-active"
                            >
                                <span
                                    aria-hidden
                                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted"
                                >
                                    <GlanceIcon k={r.key} />
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span
                                        data-ph-mask=""
                                        className="block text-[13.5px] font-medium [overflow-wrap:anywhere]"
                                    >
                                        {r.title}
                                    </span>
                                    {r.sub ? (
                                        <span
                                            data-ph-mask=""
                                            className="mt-0.5 block text-[12.5px] text-muted-foreground"
                                        >
                                            {r.sub}
                                        </span>
                                    ) : null}
                                </span>
                                {r.badge ? (
                                    <StatusBadge
                                        tone="warning"
                                        data-ph-unmask=""
                                    >
                                        {r.badge}
                                    </StatusBadge>
                                ) : null}
                                <ChevronRight
                                    aria-hidden
                                    className="size-4 shrink-0 text-muted-foreground"
                                />
                            </button>
                        </li>
                    ))}
                </ul>
            ) : null}
            {deskOrder.map((k) => {
                const c = cards.get(k);
                return c ? (
                    <div key={k} className="hidden lg:block">
                        {c.node}
                    </div>
                ) : null;
            })}
            {/* A read that failed says so on both, with no row to open. */}
            {d.invoices === null ? (
                <section className={CARD}>
                    <Retry what="Invoices" />
                </section>
            ) : null}
            {d.subscriptions === null ? (
                <section className={CARD}>
                    <Retry what="The membership" />
                </section>
            ) : null}
            {visitsOn ? (
                <VisitsCard contactId={d.contact.id} zone={zone} />
            ) : null}
            <QuickLook
                open={shown !== undefined}
                onOpenChange={(o) => {
                    if (!o) setOpen(null);
                }}
                side="bottom"
                title={shown?.title ?? ""}
                description={shown?.title ?? ""}
            >
                {shown?.node}
            </QuickLook>
        </>
    );
}

/** The row's icon, as the panel's cards and the feed draw each kind. */
function GlanceIcon({ k }: { k: GlanceKey }) {
    const Icon =
        k === "next"
            ? CalendarDays
            : k === "sub"
              ? Repeat
              : k === "due"
                ? ReceiptText
                : Ticket;
    return <Icon className="size-4" />;
}

function CardHead({
    title,
    children,
}: {
    title: string;
    children?: ReactNode;
}) {
    return (
        <div className="mb-2 flex items-center justify-between gap-2">
            <h3 data-ph-unmask="" className="text-[14px] font-semibold">
                {title}
            </h3>
            {children}
        </div>
    );
}

function Retry({ what, onRetry }: { what: string; onRetry?: () => void }) {
    return (
        <p
            role="status"
            data-ph-unmask=""
            className="text-[13px] text-muted-foreground"
        >
            {what} didn&rsquo;t load.{" "}
            {onRetry ? (
                <Button variant="link" size="inline" onClick={onRetry}>
                    Try again
                </Button>
            ) : null}
        </p>
    );
}

function UnpaidCard({
    due,
    d,
    canPay,
    now,
}: {
    due: DetailInvoice[];
    d: CustomerDetail;
    canPay: boolean;
    now: Date;
}) {
    const { orgId, saved } = useCustomerSave();
    const [paying, setPaying] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    async function link(id: string) {
        const res = await runAction(() => remindWithLink(id, orgId), {
            setBusy,
        });
        if (!res) return;
        if (!res.ok) return showError(res.error);
        void saved();
        const said = sendOutcome(
            res.data,
            d.contact.firstName?.trim()
                ? d.contact.firstName.trim()
                : d.contact.name,
            true,
        );
        if (said.ok) showSuccess(said.message);
        else showError(said.message);
    }
    return (
        <section
            aria-label="Unpaid"
            className="rounded-xl border border-warning bg-card px-4 py-3.5"
        >
            {due.map((v) => (
                <div key={v.id} className="mb-2 last:mb-0">
                    <CardHead title="Unpaid">
                        {v.dueAt ? (
                            <StatusBadge tone="warning" data-ph-unmask="">
                                Due {formatDate(v.dueAt, d.timezone, { now })}
                            </StatusBadge>
                        ) : null}
                    </CardHead>
                    <p className="text-[13px]">
                        {[v.number ?? "Invoice", v.planName, leftToPay(v)]
                            .filter(Boolean)
                            .join(" · ")}
                    </p>
                    {canPay ? (
                        <div className="mt-2 flex flex-wrap gap-2">
                            <Button size="sm" onClick={() => setPaying(v.id)}>
                                Take payment
                            </Button>
                            <Button
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => void link(v.id)}
                            >
                                Send payment link
                            </Button>
                        </div>
                    ) : (
                        <p
                            data-ph-unmask=""
                            className="mt-1.5 text-[12.5px] text-muted-foreground"
                        >
                            {PAY_OFF}
                        </p>
                    )}
                </div>
            ))}
            {paying ? (
                <RecordPaymentSheet
                    open
                    onOpenChange={(o) => !o && setPaying(null)}
                    invoice={{ id: paying, who: d.contact.name }}
                />
            ) : null}
        </section>
    );
}

function MembershipCard({
    sub,
    d,
    canSubs,
    canPay,
}: {
    sub: DetailSubscription;
    d: CustomerDetail;
    canSubs: boolean;
    /** `invoice:write`: renewing takes money, so it needs both. */
    canPay: boolean;
}) {
    const { orgId, saved } = useCustomerSave();
    const [pausing, setPausing] = useState(false);
    const [renewing, setRenewing] = useState(false);
    // Renew now (DEC-316): an ended membership, or one set to end.
    const renewable =
        sub.status === "CANCELLED" ||
        (sub.status === "ACTIVE" && sub.cancelAtPeriodEnd);
    const mayRenew = canSubs && canPay;
    const [busy, setBusy] = useState(false);
    const zone = d.timezone;
    const allowance =
        d.stats.classesLeft?.allowance?.subscriptionId === sub.id
            ? d.stats.classesLeft.allowance
            : null;
    const [word, tone] = subWord(sub);
    const money = d.money
        ? formatMoneyMajor(sub.pay ?? sub.price, sub.currency)
        : "amount hidden";

    async function resume() {
        const res = await runAction(() => resumeSubscription(sub.id, orgId), {
            setBusy,
        });
        if (!res) return;
        if (!res.ok) return showError(res.error);
        void saved();
        showSuccess("Membership resumed.");
    }

    return (
        <section aria-label="Membership" className={CARD}>
            <CardHead title={sub.plan.name}>
                <StatusBadge tone={tone} data-ph-unmask="">
                    {word}
                </StatusBadge>
            </CardHead>
            <p className="text-[13px] text-muted-foreground">
                {sub.status === "CANCELLED"
                    ? `Ended ${formatDate(sub.cancelledAt ?? sub.currentPeriodEnd, zone)}`
                    : sub.cancelAtPeriodEnd
                      ? `Last day ${formatDate(sub.currentPeriodEnd, zone)} · ${money}`
                      : `${sub.status === "PAUSED" ? "Paused · renews" : "Renews"} ${formatDate(sub.nextChargeAt ?? sub.currentPeriodEnd, zone)} · ${money}`}
            </p>
            {allowance ? (
                <p className="mt-0.5 text-[13px]">
                    {allowance.left} of {allowance.perMonth} classes left this
                    month
                </p>
            ) : sub.status === "ACTIVE" && sub.unlimitedClasses ? (
                <p data-ph-unmask="" className="mt-0.5 text-[13px]">
                    {sub.unlimitedClasses === "ALL"
                        ? "Unlimited classes"
                        : "Unlimited in the classes on their plan"}
                </p>
            ) : null}
            {renewable ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Button
                        size="sm"
                        variant={
                            sub.status === "CANCELLED" ? "default" : "outline"
                        }
                        disabled={!mayRenew}
                        onClick={() => setRenewing(true)}
                    >
                        Renew now
                    </Button>
                    {mayRenew ? null : (
                        <span
                            data-ph-unmask=""
                            className="text-[12.5px] text-muted-foreground"
                        >
                            {SUB_OFF}
                        </span>
                    )}
                </div>
            ) : null}
            {renewing ? (
                <RenewSheet
                    sub={sub}
                    onClose={() => setRenewing(false)}
                    onRenewed={(said) => {
                        void saved();
                        showSuccess(said);
                    }}
                />
            ) : null}
            {sub.status === "ACTIVE" || sub.status === "PAUSED" ? (
                canSubs ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                        {sub.status === "PAUSED" ? (
                            <Button
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => void resume()}
                            >
                                Resume now
                            </Button>
                        ) : (
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setPausing(true)}
                            >
                                Pause
                            </Button>
                        )}
                        <Button size="sm" variant="ghost" asChild>
                            <IntentLink
                                href={`/billing/subscriptions/${sub.id}`}
                            >
                                Open
                            </IntentLink>
                        </Button>
                    </div>
                ) : (
                    <p
                        data-ph-unmask=""
                        className="mt-1.5 text-[12.5px] text-muted-foreground"
                    >
                        {SUB_OFF}
                    </p>
                )
            ) : null}
            {pausing ? (
                <PauseSheet
                    sub={sub}
                    zone={zone}
                    onClose={() => setPausing(false)}
                    onPaused={(until) => {
                        void saved();
                        showUndo(
                            until
                                ? `Membership paused until ${formatDate(until, zone)}.`
                                : "Membership paused.",
                            async () => {
                                const back = await resumeSubscription(
                                    sub.id,
                                    orgId,
                                );
                                if (back.ok) await saved();
                                return back;
                            },
                        );
                    }}
                />
            ) : null}
        </section>
    );
}

/** What a renewal did, with the invoice only where it really goes. */
function renewedText(
    done: { already: boolean; onItsWay?: boolean },
    owed: boolean,
): string {
    if (done.already) return "Already renewed. Nothing new was made.";
    if (done.onItsWay) {
        return "Membership renewed. The invoice is on its way to them.";
    }
    // An API that doesn't say, or nothing to pay: only what is known.
    return done.onItsWay === false && owed
        ? "Membership renewed. The invoice wasn't sent to them: send it from Invoices."
        : "Membership renewed.";
}

/**
 * Renew now (VG9-3, DEC-316): the sheet is the confirm, with the plan, the
 * period it pays for and the amount. The invoice goes out as a renewal's
 * does; pressed twice, the API makes nothing new.
 */
function RenewSheet({
    sub,
    onClose,
    onRenewed,
}: {
    sub: DetailSubscription;
    onClose: () => void;
    onRenewed: (said: string) => void;
}) {
    const { orgId } = useCustomerSave();
    const [busy, setBusy] = useState(false);
    // The confirm's words, read once as the sheet opens.
    const [quote, setQuote] = useState<
        { ok: true; data: RenewQuote } | { ok: false; error: string } | null
    >(null);
    useEffect(() => {
        let live = true;
        void renewQuote(sub.id, orgId).then((r) => {
            if (live) setQuote(r.ok ? { ok: true, data: r.data } : r);
        });
        return () => {
            live = false;
        };
    }, [sub.id, orgId]);
    async function renew() {
        const res = await runAction(() => renewSubscription(sub.id, orgId), {
            setBusy,
        });
        if (!res) return;
        if (!res.ok) return showError(res.error);
        onClose();
        onRenewed(renewedText(res.data, Number(q?.amount ?? 0) > 0));
    }
    const q = quote?.ok ? quote.data : null;
    return (
        <FormSheet
            open
            bottomOnPhone
            onClose={onClose}
            title="Renew now?"
            description={
                q
                    ? `${q.planName}. We invoice ${formatMoneyMajor(q.amount, q.currency)} for ${formatDate(q.periodStart, q.timezone)} to ${formatDate(q.periodEnd, q.timezone)}. The payment link goes to them if they get emails from you. The next renewal is ${formatDate(q.nextRenewal, q.timezone)}.`
                    : quote && !quote.ok
                      ? quote.error
                      : `${sub.plan.name}. Working out the amount…`
            }
            pending={busy}
            saveLabel="Renew"
            savingLabel="Renewing…"
            cancelLabel="Not now"
            onSubmit={q ? () => renew() : undefined}
            doneOnly={!q}
        >
            {quote === null ? <Skeleton className="h-10 w-full" /> : null}
        </FormSheet>
    );
}

/** Pause: the sheet is the confirm (VG9-3); Undo for 6 seconds after. */
function PauseSheet({
    sub,
    zone,
    onClose,
    onPaused,
}: {
    sub: DetailSubscription;
    zone: string;
    onClose: () => void;
    onPaused: (until: string | null) => void;
}) {
    const { orgId } = useCustomerSave();
    const options = pauseOptions({ timezone: zone }, new Date());
    const [pick, setPick] = useState(options[1]?.key ?? options[0].key);
    const [busy, setBusy] = useState(false);
    const chosen = options.find((o) => o.key === pick) ?? options[0];
    async function pause() {
        const res = await runAction(
            () => pauseSubscription(sub.id, chosen.choice, orgId),
            { setBusy },
        );
        if (!res) return;
        if (!res.ok) return showError(res.error);
        onClose();
        onPaused(chosen.until);
    }
    return (
        <FormSheet
            open
            bottomOnPhone
            onClose={onClose}
            title="Pause the membership"
            description={`${sub.plan.name}. Renewal moves by the days paused, and autopay waits too. Their bookings stay unless you cancel them.`}
            pending={busy}
            saveLabel="Pause"
            savingLabel="Pausing…"
            cancelLabel="Keep it running"
            onSubmit={() => pause()}
        >
            <RadioCards
                label="For how long"
                options={options.map((o) => ({
                    value: o.key,
                    label: o.label,
                }))}
                value={pick}
                onChange={setPick}
            />
        </FormSheet>
    );
}

function PackCard({
    p,
    zone,
    onSell,
}: {
    p: DetailPack;
    zone: string;
    onSell: (() => void) | null;
}) {
    return (
        <section aria-label={p.pack.name} className={CARD}>
            <CardHead title={p.pack.name}>
                <StatusBadge
                    tone={p.left <= 1 ? "warning" : "neutral"}
                    data-ph-unmask=""
                >
                    {p.left} of {p.credits} left
                </StatusBadge>
            </CardHead>
            <ProgressBar
                value={p.left}
                max={p.credits}
                label={`${p.left} of ${p.credits} left`}
            />
            <p className="mt-1.5 text-[12.5px] text-muted-foreground">
                {p.used} used · ends {formatDate(p.expiresAt, zone)}
            </p>
            {p.left <= 1 && onSell ? (
                <Button
                    size="sm"
                    variant="outline"
                    className="mt-2"
                    onClick={onSell}
                >
                    Sell another pack
                </Button>
            ) : null}
        </section>
    );
}
