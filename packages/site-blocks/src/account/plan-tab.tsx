"use client";

import type { LookId } from "@saroh/block-contract";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useState } from "react";

import { destructiveAlertClasses } from "../alert";
import { autopayCheckLine, autopayStateLine } from "../autopay/words";
import { quietFill } from "../booking-flow/styles";
import { payInPersonWords } from "../lib/pay-in-person";
import { cn } from "../lib/utils";
import type { JoinablePlan } from "../prices/join-sheet";
import { JoinSheet } from "../prices/join-sheet";
import { AutopaySheet } from "./autopay-sheet";
import { BuyPackSheet } from "./buy-pack-sheet";
import { CancelSheet } from "./cancel-sheet";
import type {
    AccountPack,
    AccountPlanTab,
    AccountSubscription,
    AccountView,
} from "./model";
import {
    accountDate,
    accountMoney,
    planClassesLine,
    planGstLine,
    planLine,
    planPrice,
} from "./model";
import type { PlanPacksShop } from "./packs-api";
import {
    AccountCard,
    buttonClasses,
    Tag,
    textLink,
    Unavailable,
} from "./parts";
import { PauseSheet } from "./pause-sheet";
import type { PlanApi, PlanChangeResult } from "./plan-api";
import { PLAN_OFFLINE } from "./plan-api";
import { RenewSheet } from "./renew-sheet";

/**
 * The account's Plan tab (round-2 plan A, A8; board FTA-Plan B, plan
 * 2026-12-07-001 U14): the membership and the class packs side by side
 * from tablet width up, stacked on a phone. The membership card has the
 * plan's name, its price and next payment, and how autopay stands under a
 * rule; the pack card has the classes left as a meter and the day to use
 * them by.
 *
 * From here a member pauses for 2, 4 or 8 weeks (when the business lets
 * them), resumes, cancels at the end of the period ("Pause instead" first),
 * and pays an overdue invoice with "Pay now", which opens a pay link made
 * that moment. There is no plan change (default 8), no skipping a month and
 * no list of coming charges (deferred by the owner, 7 Dec). Where the
 * business's provider takes autopay (`tab.autopayMethods`, D12), each plan
 * says how its autopay stands and offers "Set up autopay" or "Change how
 * autopay pays". Everything goes through the site's server actions (`api`).
 *
 * With packs on sale (A11, `packs`), the pack card shows even with none
 * held, and "Buy a pack" opens the sheet that buys one online — or says to
 * buy in person, in the business's own words, when it takes no payment
 * online.
 *
 * With no plan, "See plans" goes to the site's Prices page (G20), where the
 * member can join one — when the site has one to show.
 */

export type { PayNowResult, PlanApi, PlanChangeResult } from "./plan-api";

export interface PlanTabProps {
    account: AccountView;
    tab: AccountPlanTab;
    api: PlanApi;
    /** Packs on sale online and the actions that buy one (A11). */
    packs?: PlanPacksShop | null;
    /**
     * The site's Prices page, where plans are joined (G20), or null when
     * the site shows none (no "See plans").
     */
    plansHref?: string | null;
    /** Where a class is booked with a pack ("Book a class"); null: none. */
    bookHref?: string | null;
    /**
     * The public API a checkout's return is posted to (P1), so buying a
     * pack or turning autopay on moves on without waiting for the webhook.
     */
    apiUrl?: string;
    /**
     * The site's look (DEC-172, U12): her plan first. Someone with packs
     * and no membership sees the packs, then one line about plans, in
     * place of a "No plan yet" card above them. Classic is as before.
     */
    look?: LookId;
}

/** What is being done, to which plan: one thing at a time. */
type Busy = { ref: string; what: "pay" | "resume" } | null;

type Open =
    | { kind: "pause"; plan: AccountSubscription }
    | { kind: "cancel"; plan: AccountSubscription }
    | { kind: "autopay"; plan: AccountSubscription }
    | { kind: "buy" }
    | { kind: "renew"; plan: { ref: string; name: string } }
    | { kind: "join"; plan: JoinablePlan }
    | null;

export function PlanTab({
    account,
    tab: initial,
    api,
    packs: shop = null,
    plansHref = null,
    bookHref = null,
    apiUrl,
    look,
}: PlanTabProps) {
    const router = useRouter();
    const [tab, setTab] = useState(initial);
    // A refresh from the server (after a pack is bought, A11) brings the
    // tab as it is now: taken while rendering, as React advises for state
    // that follows a prop.
    const [fromServer, setFromServer] = useState(initial);
    if (initial !== fromServer) {
        setFromServer(initial);
        setTab(initial);
    }
    const [open, setOpen] = useState<Open>(null);
    const [busy, setBusy] = useState<Busy>(null);
    const [said, setSaid] = useState<string | null>(null);
    const [problem, setProblem] = useState<string | null>(null);

    function done(result: Extract<PlanChangeResult, { ok: true }>) {
        setTab(result.tab);
        setOpen(null);
        setProblem(null);
        setSaid(result.message);
        router.refresh();
    }

    async function resume(plan: AccountSubscription) {
        if (busy) return;
        setBusy({ ref: plan.ref, what: "resume" });
        setSaid(null);
        setProblem(null);
        const result = await api
            .resume(plan.ref)
            .catch((): PlanChangeResult => ({
                ok: false,
                message: PLAN_OFFLINE,
            }));
        setBusy(null);
        if (result.ok) done(result);
        else setProblem(result.message);
    }

    async function payNow(plan: AccountSubscription) {
        if (busy) return;
        setBusy({ ref: plan.ref, what: "pay" });
        setSaid(null);
        setProblem(null);
        const result = await api
            .payNow(plan.ref)
            .catch(() => ({ ok: false as const, message: PLAN_OFFLINE }));
        if (result.ok) {
            // The pay page is the business's own; the link was made just now.
            window.location.assign(result.url);
            return;
        }
        setBusy(null);
        setProblem(result.message);
    }

    const plans = tab.subscriptions;
    const packs = tab.packs;
    // Renew now (DEC-316): where the site can. An ending plan has its next
    // period invoiced; an ended one is joined again, paid first.
    const renewing = api.renew && api.renewQuote ? api.renew : null;
    const onRenew = renewing
        ? (plan: { ref: string; name: string }) => {
              setSaid(null);
              setProblem(null);
              setOpen({ kind: "renew", plan });
          }
        : null;
    const endedCards = (tab.ended ?? []).map((e) => {
        const plan = api.join && e.renew !== false ? e.plan : null;
        return (
            <AccountCard
                key={e.ref}
                labelledBy={`plan-ended-${e.ref}`}
                title={e.name}
                lead={
                    plan
                        ? `Ended ${accountDate(e.endedOn, e.timezone)}.`
                        : `Ended ${accountDate(e.endedOn, e.timezone)}. Renew ${payInPersonWords()}.`
                }
                actions={
                    plan ? (
                        <button
                            type="button"
                            className={buttonClasses(true)}
                            disabled={busy !== null}
                            onClick={() => {
                                setSaid(null);
                                setProblem(null);
                                setOpen({ kind: "join", plan });
                            }}
                        >
                            Renew now
                        </button>
                    ) : undefined
                }
            />
        );
    });
    // Autopay only where the provider takes it and the site can start it.
    const autopayMethods = api.startAutopay ? (tab.autopayMethods ?? []) : [];
    const canBuy = shop !== null && shop.onSale.packs.length > 0;
    const showPacks = !packs.ok || packs.value.length > 0 || canBuy;
    const held = packs.ok ? packs.value : [];
    // Hidden by the business (DEC-316): never "No plan yet" to a member.
    const membershipCards =
        tab.membership === false ? null : !plans.ok ? (
            <AccountCard labelledBy="plan-membership" title="Membership">
                <Unavailable what="Your plan" />
            </AccountCard>
        ) : plans.value.length === 0 && endedCards.length > 0 ? (
            endedCards
        ) : plans.value.length === 0 ? (
            <AccountCard
                labelledBy="plan-membership"
                title="No plan yet"
                lead={`You're not on a plan with ${account.businessName}.`}
                actions={
                    plansHref ? (
                        <a href={plansHref} className={buttonClasses(true)}>
                            See plans
                        </a>
                    ) : undefined
                }
            />
        ) : (
            plans.value.map((plan, i) => (
                <PlanCard
                    key={plan.ref}
                    id={`plan-${i}`}
                    plan={plan}
                    busy={busy?.ref === plan.ref ? busy.what : null}
                    disabled={busy !== null}
                    onPayNow={() => void payNow(plan)}
                    onPause={() => {
                        setSaid(null);
                        setOpen({ kind: "pause", plan });
                    }}
                    onResume={() => void resume(plan)}
                    onRenew={
                        onRenew && plan.canRenew ? () => onRenew(plan) : null
                    }
                    onCancel={() => {
                        setSaid(null);
                        setOpen({ kind: "cancel", plan });
                    }}
                    onAutopay={
                        autopayMethods.length > 0
                            ? () => {
                                  setSaid(null);
                                  setProblem(null);
                                  setOpen({ kind: "autopay", plan });
                              }
                            : null
                    }
                />
            ))
        );
    const bookable = bookHref && held.some((p) => p.live) ? bookHref : null;
    const packsCard = showPacks ? (
        <section
            aria-labelledby="plan-packs"
            data-account-packs=""
            className={SIDE_CARD}
        >
            {/* Each pack says its own name; the card's name is for a
                screen reader, and shows while there is no pack to name. */}
            <h2
                id="plan-packs"
                className={cn(
                    held.length > 0
                        ? "sr-only"
                        : "font-site-heading text-site-fg m-0 text-[calc(1.0625rem*var(--site-heading-scale,1))] font-semibold leading-snug",
                )}
            >
                Class packs
            </h2>
            {!packs.ok ? <Unavailable what="Your packs" /> : null}
            {packs.ok && held.length === 0 ? (
                <p className="text-site-body m-0 mt-1.5 text-[15px]">
                    No packs.
                </p>
            ) : null}
            {held.map((pack, i) => (
                <PackBlock
                    key={`${pack.name}-${pack.expiresAt}-${i}`}
                    pack={pack}
                    first={i === 0}
                />
            ))}
            {bookable || canBuy ? (
                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
                    {bookable ? (
                        <Link href={bookable} className={buttonClasses(true)}>
                            Book a class
                        </Link>
                    ) : null}
                    {canBuy ? (
                        <button
                            type="button"
                            className={
                                bookable ? wordButton : buttonClasses(false)
                            }
                            disabled={busy !== null}
                            onClick={() => {
                                setSaid(null);
                                setProblem(null);
                                setOpen({ kind: "buy" });
                            }}
                        >
                            {held.length > 0
                                ? "Buy another pack"
                                : "Buy a pack"}
                        </button>
                    ) : null}
                </div>
            ) : null}
        </section>
    ) : null;
    // Under a look her plan comes first: packs and no membership put the
    // packs at the top and plans in one line under them.
    // An ended plan keeps its own card, and hidden ones aren't spoken of.
    const packsFirst =
        look !== undefined &&
        tab.membership !== false &&
        plans.ok &&
        plans.value.length === 0 &&
        endedCards.length === 0 &&
        packs.ok &&
        packs.value.length > 0;
    // Side by side (board B) only while there is a plan and a pack card.
    const sideBySide = plans.ok && plans.value.length > 0 && packsCard !== null;

    return (
        <div className="grid gap-3.5">
            {said ? (
                <p role="status" className="text-site-body text-sm">
                    {said}
                </p>
            ) : null}
            {problem ? (
                <p role="alert" className={destructiveAlertClasses}>
                    {problem}
                </p>
            ) : null}

            {packsFirst ? (
                <>
                    {packsCard}
                    <p
                        data-account-plan-line=""
                        className="text-site-body text-[15px] leading-normal"
                    >
                        {`You're not on a membership with ${account.businessName}.`}
                        {plansHref ? (
                            <>
                                {" "}
                                <a href={plansHref} className={textLink}>
                                    See plans
                                </a>
                            </>
                        ) : null}
                    </p>
                </>
            ) : (
                <div
                    data-account-plan-grid=""
                    className={cn(
                        "grid gap-3.5 md:gap-5",
                        sideBySide && "md:grid-cols-2 md:items-start",
                    )}
                >
                    {sideBySide ? (
                        <div className="grid min-w-0 gap-3.5 md:gap-5">
                            {membershipCards}
                        </div>
                    ) : (
                        membershipCards
                    )}
                    {packsCard}
                </div>
            )}

            {shop && canBuy ? (
                <BuyPackSheet
                    open={open?.kind === "buy"}
                    onClose={() => setOpen(null)}
                    onSale={shop.onSale}
                    businessName={account.businessName}
                    customer={{ name: account.name, email: account.email }}
                    api={shop.api}
                    apiUrl={apiUrl}
                    onBought={(message) => {
                        setOpen(null);
                        setProblem(null);
                        setSaid(message);
                        // The new pack is read with the tab.
                        router.refresh();
                    }}
                />
            ) : null}
            {api.startAutopay ? (
                <AutopaySheet
                    plan={open?.kind === "autopay" ? open.plan : null}
                    methods={autopayMethods}
                    checks={tab.autopayChecks}
                    onClose={() => setOpen(null)}
                    start={api.startAutopay}
                    businessName={account.businessName}
                    customer={{ name: account.name, email: account.email }}
                    apiUrl={apiUrl}
                />
            ) : null}
            {api.join ? (
                <JoinSheet
                    plan={open?.kind === "join" ? open.plan : null}
                    onClose={() => setOpen(null)}
                    businessName={account.businessName}
                    customer={{ name: account.name, email: account.email }}
                    api={api.join}
                    apiUrl={apiUrl}
                    autopayMethods={autopayMethods}
                    onJoined={(message) => {
                        setOpen(null);
                        setSaid(message);
                        router.refresh();
                    }}
                    // The layout draws the signed-out state.
                    onSignedOut={() => {
                        setOpen(null);
                        router.refresh();
                    }}
                />
            ) : null}
            {renewing && api.renewQuote ? (
                <RenewSheet
                    plan={open?.kind === "renew" ? open.plan : null}
                    onClose={() => setOpen(null)}
                    quote={api.renewQuote}
                    renew={renewing}
                    onRenewed={(message) => {
                        setOpen(null);
                        setSaid(message);
                        router.refresh();
                    }}
                />
            ) : null}
            <PauseSheet
                plan={open?.kind === "pause" ? open.plan : null}
                weeks={tab.pauseWeeks}
                onClose={() => setOpen(null)}
                pause={api.pause}
                onDone={done}
            />
            <CancelSheet
                plan={open?.kind === "cancel" ? open.plan : null}
                canPauseInstead={
                    open?.kind === "cancel" &&
                    open.plan.canPause &&
                    tab.pauseWeeks.length > 0
                }
                onClose={() => setOpen(null)}
                cancel={api.cancel}
                onDone={done}
                onPauseInstead={() =>
                    setOpen((o) =>
                        o?.kind === "cancel"
                            ? { kind: "pause", plan: o.plan }
                            : o,
                    )
                }
            />
        </div>
    );
}

/** A plan or pack card (board B): the surface `AccountCard` has. */
const SIDE_CARD =
    "bg-site-surface border-site-border min-w-0 rounded-[calc(var(--site-radius)+12px)] border p-4 shadow-[0_1px_2px_hsl(var(--site-fg)/0.06)] md:p-6";

/** The card's big line: the plan's name, or the classes a pack has left. */
const SIDE_TITLE =
    "font-site-heading text-site-fg m-0 mt-2 text-[calc(1.5rem*var(--site-heading-scale,1))] font-semibold leading-tight tracking-[-0.015em] [overflow-wrap:anywhere] [text-wrap:balance] md:text-[calc(1.875rem*var(--site-heading-scale,1))]";

/** A quieter action in words ("Cancel plan", "Change how autopay pays"), 44px tall. */
const wordButton = cn(
    textLink,
    "inline-flex min-h-11 items-center bg-transparent px-0.5 text-left text-[15px] font-semibold disabled:cursor-default disabled:opacity-60",
);

/** The small label over a card, with its tag on the right. */
function CardLabel({ label, tag }: { label: string; tag: ReactNode }) {
    return (
        <div className="flex items-center justify-between gap-3">
            <p className="text-site-body m-0 min-w-0 truncate text-[14px]">
                {label}
            </p>
            {tag}
        </div>
    );
}

function PlanCard({
    id,
    plan,
    busy,
    disabled,
    onPayNow,
    onPause,
    onResume,
    onRenew,
    onCancel,
    onAutopay,
}: {
    id: string;
    plan: AccountSubscription;
    busy: "pay" | "resume" | null;
    disabled: boolean;
    onPayNow: () => void;
    onPause: () => void;
    onResume: () => void;
    /** Renew now on a plan set to end (DEC-316); null: not offered. */
    onRenew: (() => void) | null;
    onCancel: () => void;
    /** Set up autopay, or change how it pays (D12); null: not offered. */
    onAutopay: (() => void) | null;
}) {
    const overdue = plan.payNow;
    const sub = overdue
        ? `${accountMoney(overdue.total, overdue.currency)} is overdue${overdue.dueAt ? ` since ${accountDate(overdue.dueAt, plan.timezone)}` : ""}`
        : planLine(plan);
    const classes = planClassesLine(plan);
    // The GST in or on what each renewal costs to pay, where the API said.
    const gstLine = planGstLine(plan);
    const autopay = autopayStateLine(plan.autopay);
    // When autopay next takes money (D13B): a charge queued for a later
    // day, or the next renewal's by the business's timing.
    const nextCharge = plan.autopayNextCharge
        ? `Next autopay charge: ${accountDate(plan.autopayNextCharge.at, plan.timezone)}`
        : null;
    // A charge under way (D13): said, and nothing else to pay meanwhile.
    const charging =
        plan.autopayCharging && !nextCharge
            ? `Autopay charge in progress · ${accountDate(plan.autopayCharging.at, plan.timezone)}`
            : null;
    // The ₹1 check its set-up took, and where its refund is (DEC-064).
    const check = plan.autopay?.check
        ? autopayCheckLine(plan.autopay.check)
        : null;
    const autopayOn =
        plan.autopay?.state === "ON" || plan.autopay?.state === "PAUSED";
    // A set-up still being confirmed isn't started again from here.
    const autopayAction =
        onAutopay && plan.autopay?.state !== "PENDING" && !plan.endsAt
            ? autopayOn
                ? "Change how autopay pays"
                : "Set up autopay"
            : null;
    const autopayLines = [autopay, charging, nextCharge, check].filter(
        (line): line is string => !!line,
    );
    return (
        <section
            aria-labelledby={id}
            data-account-plan-card=""
            className={SIDE_CARD}
        >
            <CardLabel
                label="Membership"
                tag={
                    overdue ? (
                        <Tag tone="accent">Needs you</Tag>
                    ) : plan.status === "PAUSED" ? (
                        <Tag tone="quiet">Paused</Tag>
                    ) : plan.endsAt ? (
                        <Tag tone="quiet">Ending</Tag>
                    ) : (
                        <Tag tone="accent">Active</Tag>
                    )
                }
            />
            <h2 id={id} className={SIDE_TITLE}>
                {plan.name}
            </h2>
            <div className="text-site-body mt-2 grid gap-0.5 text-[15px] leading-normal">
                <p className="text-site-fg m-0 tabular-nums">
                    {planPrice(plan)}
                </p>
                {gstLine ? (
                    <p data-price-gst="" className="m-0 tabular-nums">
                        {gstLine}
                    </p>
                ) : null}
                <p className="m-0">{sub}</p>
                {classes ? <p className="m-0">{classes}</p> : null}
            </div>
            {autopayLines.length > 0 || autopayAction ? (
                <div
                    data-account-autopay=""
                    className="border-site-border mt-4 grid justify-items-start gap-0.5 border-t pt-4 text-[15px] leading-normal"
                >
                    <p className="text-site-fg m-0 font-semibold">Autopay</p>
                    {autopayLines.map((line) => (
                        <p key={line} className="text-site-body m-0">
                            {line}
                        </p>
                    ))}
                    {autopayAction && onAutopay ? (
                        <button
                            type="button"
                            className={wordButton}
                            disabled={disabled}
                            onClick={onAutopay}
                        >
                            {autopayAction}
                        </button>
                    ) : null}
                </div>
            ) : null}
            {overdue ||
            onRenew ||
            plan.canResume ||
            plan.canPause ||
            plan.canCancel ? (
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                    {onRenew && !overdue ? (
                        <button
                            type="button"
                            className={buttonClasses(true)}
                            disabled={disabled}
                            onClick={onRenew}
                        >
                            Renew now
                        </button>
                    ) : null}
                    {overdue ? (
                        <button
                            type="button"
                            className={buttonClasses(true)}
                            disabled={disabled}
                            onClick={onPayNow}
                        >
                            {busy === "pay" ? "Opening…" : "Pay now"}
                        </button>
                    ) : null}
                    {plan.canResume ? (
                        <button
                            type="button"
                            className={buttonClasses(false)}
                            disabled={disabled}
                            onClick={onResume}
                        >
                            {busy === "resume" ? "Resuming…" : "Resume"}
                        </button>
                    ) : plan.canPause ? (
                        <button
                            type="button"
                            className={buttonClasses(false)}
                            disabled={disabled}
                            onClick={onPause}
                        >
                            Pause
                        </button>
                    ) : null}
                    {plan.canCancel ? (
                        <button
                            type="button"
                            className={wordButton}
                            disabled={disabled}
                            onClick={onCancel}
                        >
                            Cancel plan
                        </button>
                    ) : null}
                </div>
            ) : null}
        </section>
    );
}

/** A meter has one segment per class up to this many; beyond, one bar. */
const METER_SEGMENTS = 12;

/** "3 of 5 classes left". */
function classesLeft(pack: AccountPack): string {
    return `${pack.left} of ${pack.credits} ${pack.credits === 1 ? "class" : "classes"} left`;
}

/** What a pack has left, drawn (board B). */
function PackMeter({ pack }: { pack: AccountPack }) {
    const left = Math.max(0, Math.min(pack.left, pack.credits));
    if (pack.credits <= METER_SEGMENTS) {
        return (
            <div
                role="img"
                aria-label={classesLeft(pack)}
                className="mt-4 flex gap-1.5"
            >
                {Array.from({ length: pack.credits }, (_, i) => (
                    <i
                        key={i}
                        className={cn(
                            "h-2.5 flex-1 rounded-full",
                            i < left ? "bg-site-accent" : quietFill,
                        )}
                    />
                ))}
            </div>
        );
    }
    return (
        <div
            role="img"
            aria-label={classesLeft(pack)}
            className={cn("mt-4 h-2.5 overflow-hidden rounded-full", quietFill)}
        >
            <i
                className="bg-site-accent block h-full rounded-full"
                style={{ width: `${(left / pack.credits) * 100}%` }}
            />
        </div>
    );
}

/** One pack: its name, the classes left, the meter, its last day. */
function PackBlock({ pack, first }: { pack: AccountPack; first: boolean }) {
    return (
        <div
            data-account-pack=""
            className={cn(!first && "border-site-border mt-5 border-t pt-5")}
        >
            <CardLabel
                label={pack.name}
                tag={
                    pack.live ? (
                        <Tag tone="accent">Active</Tag>
                    ) : (
                        <Tag tone="quiet">Used up</Tag>
                    )
                }
            />
            <p className={SIDE_TITLE}>{classesLeft(pack)}</p>
            <PackMeter pack={pack} />
            <p className="text-site-body m-0 mt-3 text-[15px]">
                {`Use them by ${accountDate(pack.expiresAt)}.`}
            </p>
        </div>
    );
}
