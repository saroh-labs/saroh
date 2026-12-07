import type { LookId } from "@saroh/block-contract";
import Link from "next/link";
import type { ReactNode } from "react";

import type { AccountTrackStep } from "../account/model";
import { gstLineWords, gstOnPriceOf } from "../lib/gst-price";
import { formatAmount } from "../lib/money";
import { emailed, toldText } from "../lib/told";
import { cn } from "../lib/utils";
import type { BusinessReach } from "../reach-links";
import { hasReach, ReachLinks } from "../reach-links";
import { SoldByLine } from "../sold-by";
import { shopStyles } from "./look-shop";
import type {
    OrderConfirmationData,
    OrderConfirmationLookup,
} from "./order-confirmation";
import { toPayLead } from "./order-confirmation";

/**
 * Order placed (DEC-172, plan U10, board FTS-Placed A): `/shop/order/<ref>`
 * for Folio, Quiet and Live, and drawable with no look in Classic's shapes
 * (`shopStyles(undefined)`, U16), though Classic's route still draws
 * `OrderConfirmation` until the owner has seen the pictures.
 *
 * ONLY WHAT IS KNOWN. The receipt and what happens next: the order's
 * number, its lines and money (what is still due at the handover), the
 * pick-up place or the delivery address, the GSTIN given for the invoice,
 * and a progress line from the read's own `steps` (U2): no steps, no line.
 * "We'll email you" only when the business's own email sends it. A pick-up
 * order never says "on its way"; only a delivery does.
 *
 * The one filled button is "See it in your orders" where the account area
 * serves (KTD-14), else "Back to the shop". Signed out offers the site's
 * sign-in; another customer's order is not found; a read that failed says
 * so and offers Try again (the page is a private path, never kept).
 */

/**
 * What happens next, in words: pick-up and delivery said apart. "We'll
 * email you" only when the business's own email sends it (`reach`); else
 * the business will be in touch, as Classic says.
 */
export function placedNext(
    order: OrderConfirmationData,
    businessName: string,
): string {
    const pickup =
        order.fulfilment.type === "PICKUP" || order.fulfilment.pickup !== null;
    if (order.refunded) return "Your money has been sent back.";
    const pay = order.toPay ? `${toPayLead(order.toPay)} ` : "";
    const who = emailed(order.reach)
        ? "We'll email you"
        : `${businessName} will be in touch`;
    return pickup
        ? `${pay}${who} when it's ready for pick-up.`
        : `${pay}${who} when it's on its way.`;
}

const bone = "bg-site-border rounded-site-s block";

/** The page's column: the board's 720px, one column at every width. */
const COLUMN =
    "mx-auto w-full max-w-[720px] px-[var(--site-page-margin,20px)] pb-[var(--site-section-padding,64px)] pt-10 min-[700px]:pt-[72px]";

/** `/shop/order/<ref>` while it loads: mark, title, steps, receipt. */
export function PlacedSkeleton() {
    return (
        <section
            data-placed-skeleton=""
            aria-busy="true"
            aria-label="Loading your order"
            className={COLUMN}
        >
            <span className={cn(bone, "size-14 rounded-full")} />
            <span className={cn(bone, "mt-6 h-12 w-3/5 min-[700px]:h-16")} />
            <span className={cn(bone, "mt-4 h-5 w-4/5")} />
            <div className="mt-8 grid gap-3">
                <span className={cn(bone, "h-14 w-full")} />
                <span className={cn(bone, "h-14 w-full")} />
                <span className={cn(bone, "h-14 w-full")} />
            </div>
            <span className={cn(bone, "mt-8 h-64 w-full")} />
            <span className={cn(bone, "rounded-site mt-7 h-12 w-56")} />
        </section>
    );
}

/** A step's mark: done is a tick, now is filled, next is a ring. */
function StepMark({ state }: { state: AccountTrackStep["state"] }) {
    return (
        <span
            aria-hidden="true"
            className={cn(
                "flex size-11 items-center justify-center rounded-full",
                state === "next"
                    ? "border-site-border text-site-muted border"
                    : "bg-site-accent text-site-accent-fg",
            )}
        >
            {state === "done" ? (
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
                    <path
                        d="m5 12 5 5 9-10"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            ) : (
                <span
                    className={cn(
                        "size-2.5 rounded-full",
                        state === "now"
                            ? "bg-current"
                            : "border border-current",
                    )}
                />
            )}
        </span>
    );
}

const STEP_WORD: Record<AccountTrackStep["state"], string> = {
    done: "Done",
    now: "Now",
    next: "Next",
};

/** The progress line: the read's steps, as the account's Track words them. */
function Steps({ steps }: { steps: AccountTrackStep[] }) {
    return (
        <ol
            data-placed-steps=""
            aria-label="Where your order is"
            className="border-site-border m-0 mt-8 list-none border-t p-0"
        >
            {steps.map((step, i) => (
                <li
                    key={`${step.label}-${i}`}
                    data-step-state={step.state}
                    aria-current={step.state === "now" ? "step" : undefined}
                    className="border-site-border grid grid-cols-[44px_minmax(0,1fr)] items-center gap-3.5 border-b py-3.5"
                >
                    <StepMark state={step.state} />
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                        <span className="sr-only">
                            {STEP_WORD[step.state]}:{" "}
                        </span>
                        <span
                            className={cn(
                                "block font-semibold",
                                step.state === "next"
                                    ? "text-site-muted"
                                    : "text-site-fg",
                            )}
                        >
                            {step.label}
                        </span>
                        {step.line ? (
                            <span className="text-site-body block text-[15px]">
                                {step.line}
                            </span>
                        ) : null}
                    </span>
                </li>
            ))}
        </ol>
    );
}

/** What the total is, said for what is still due. */
function totalWords(order: OrderConfirmationData): string {
    if (order.refunded) return "Paid, then refunded";
    if (!order.toPay) return "Paid";
    return order.toPay === "Pay on delivery"
        ? "To pay on delivery"
        : "To pay at pick-up";
}

export function LookOrderPlaced({
    look,
    lookup,
    businessName,
    soldBy = null,
    shopHref = "/shop",
    ordersHref = null,
    signIn = null,
    retryHref = null,
    reach = null,
}: {
    /** Folio, Quiet or Live; absent draws Classic's shapes (U16). */
    look?: LookId;
    lookup: OrderConfirmationLookup;
    businessName: string;
    soldBy?: string | null;
    shopHref?: string;
    /** The account's Orders, only while the account area serves (KTD-14). */
    ordersHref?: string | null;
    /** The site's own sign-in, drawn when the page was opened signed out. */
    signIn?: ReactNode;
    /** The page's own address, asked for again by Try again. */
    retryHref?: string | null;
    /** The business's phone and WhatsApp, for an order we can't find. */
    reach?: BusinessReach | null;
}) {
    const shape = shopStyles(look);

    if (!lookup.ok) {
        const failed = lookup.reason === "unavailable";
        const words =
            lookup.reason === "signed-out"
                ? {
                      title: "Sign in to see this order",
                      lead: "Orders show only to whoever placed them.",
                  }
                : failed
                  ? {
                        title: "We couldn't load your order",
                        lead: "This page didn't load. Nothing about your order has changed. Try again in a moment.",
                    }
                  : {
                        title: "We can't find that order",
                        lead: hasReach(reach)
                            ? "Ask us and we'll look it up."
                            : `It may still be being confirmed. If you paid, ${businessName} will be in touch.`,
                    };
        const entry = lookup.reason === "signed-out" ? signIn : null;
        const retry = failed ? retryHref : null;
        return (
            <section data-look-placed={look ?? "classic"} className={COLUMN}>
                <div
                    data-page-state={failed ? "failed" : "empty"}
                    role={failed ? "alert" : undefined}
                >
                    <h1 className={shape.title}>{words.title}</h1>
                    <p className="text-site-body mt-4 max-w-[52ch] text-[16.5px] leading-[1.6]">
                        {words.lead}
                    </p>
                </div>
                {entry ? <div className="mt-6">{entry}</div> : null}
                <div className="mt-6 flex flex-wrap items-center gap-3">
                    {retry ? (
                        // A plain link: the page is asked for again.
                        <a href={retry} className={shape.primary()}>
                            Try again
                        </a>
                    ) : null}
                    <Link
                        href={shopHref}
                        className={
                            entry || retry ? shape.outline : shape.primary()
                        }
                    >
                        Back to the shop
                    </Link>
                </div>
                {lookup.reason === "missing" ? (
                    <ReachLinks reach={reach} className="mt-4" />
                ) : null}
            </section>
        );
    }

    const { order } = lookup;
    const money = (amount: string) => formatAmount(amount, order.currency);
    const { pickup, deliverTo, label } = order.fulfilment;
    const row = "text-site-body flex justify-between gap-3 py-1.5";

    return (
        <section data-look-placed={look ?? "classic"} className={COLUMN}>
            {/* The moment it worked, in the site's own accent. A refund
                is not one. */}
            {order.refunded ? null : (
                <span
                    aria-hidden="true"
                    data-order-mark=""
                    className="bg-site-accent text-site-accent-fg flex size-14 items-center justify-center rounded-full"
                >
                    <svg viewBox="0 0 24 24" width="28" height="28" fill="none">
                        <path
                            d="m5 12 5 5 9-10"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>
                </span>
            )}
            <h1 className={cn(shape.title, "mt-6")}>
                {order.refunded ? "This order was refunded" : "Thank you"}
            </h1>
            <p className="text-site-body mt-3 max-w-[52ch] text-[16.5px] leading-[1.6] [overflow-wrap:anywhere]">
                {order.refunded
                    ? `Order ${order.orderNumber}. `
                    : `Order ${order.orderNumber} is placed. ${toldText(order.reach, order.email)} `}
                {placedNext(order, businessName)}
            </p>

            {order.steps && order.steps.length > 0 && !order.refunded ? (
                <Steps steps={order.steps} />
            ) : null}

            <div
                data-site-rise=""
                data-order-receipt=""
                className={cn(shape.panel, "mt-8 p-5 min-[700px]:p-6")}
            >
                <p className={shape.label}>Order {order.orderNumber}</p>
                <ul className="m-0 mt-2 list-none p-0">
                    {order.lines.map((line, i) => {
                        const gst = gstOnPriceOf(line.gst);
                        return (
                            <li
                                key={`${line.name}-${line.variant ?? ""}-${i}`}
                                className="border-site-border flex items-start gap-3 border-b py-3.5"
                            >
                                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                                    <span className="text-site-fg block font-semibold">
                                        {line.name}
                                    </span>
                                    <span className="text-site-body block text-[15px]">
                                        {line.variant
                                            ? `${line.variant} · `
                                            : ""}
                                        Qty {line.quantity}
                                    </span>
                                    {gst ? (
                                        <span
                                            data-line-gst=""
                                            className="text-site-muted block text-[14px] tabular-nums"
                                        >
                                            {gstLineWords(gst, order.currency)}
                                        </span>
                                    ) : null}
                                </span>
                                <span className="text-site-fg shrink-0 tabular-nums">
                                    {money(line.amount)}
                                </span>
                            </li>
                        );
                    })}
                </ul>
                <dl className="mt-2 text-[15px]">
                    <div className={row}>
                        <dt>Subtotal</dt>
                        <dd className="m-0 tabular-nums">
                            {money(order.subtotal)}
                        </dd>
                    </div>
                    {order.discount ? (
                        <div className={row}>
                            <dt>
                                {order.discountCode
                                    ? `Code ${order.discountCode}`
                                    : "Discount"}
                            </dt>
                            <dd className="m-0 tabular-nums">
                                −{money(order.discount)}
                            </dd>
                        </div>
                    ) : null}
                    {order.delivery ? (
                        <div className={row}>
                            <dt>{label}</dt>
                            <dd className="m-0 tabular-nums">
                                {money(order.delivery)}
                            </dd>
                        </div>
                    ) : null}
                    <div
                        data-placed-total=""
                        className="text-site-fg border-site-border mt-2 flex items-baseline justify-between gap-3 border-t pt-3 font-semibold"
                    >
                        <dt>{totalWords(order)}</dt>
                        <dd className="font-site-heading m-0 text-[calc(1.375rem*var(--site-heading-scale,1))] tabular-nums">
                            {money(order.total)}
                        </dd>
                    </div>
                </dl>
                {pickup || deliverTo || order.gstin ? (
                    <dl className="border-site-border mt-4 grid grid-cols-[minmax(0,6.5rem)_minmax(0,1fr)] gap-x-4 gap-y-3 border-t pt-4 text-[15px] leading-relaxed">
                        {pickup || deliverTo ? (
                            <>
                                <dt className={shape.label}>
                                    {pickup ? "Pick-up from" : "Deliver to"}
                                </dt>
                                <dd className="text-site-fg m-0 [overflow-wrap:anywhere]">
                                    {pickup ? (
                                        <>
                                            {pickup.address ?? pickup.name}
                                            {pickup.hours
                                                ? `. Open ${pickup.hours}.`
                                                : null}
                                        </>
                                    ) : deliverTo ? (
                                        <>
                                            {deliverTo.name
                                                ? `${deliverTo.name}, `
                                                : null}
                                            {deliverTo.lines.join(", ")}
                                        </>
                                    ) : null}
                                </dd>
                            </>
                        ) : null}
                        {order.gstin ? (
                            <>
                                <dt className={shape.label}>GSTIN</dt>
                                <dd className="text-site-fg m-0 tabular-nums [overflow-wrap:anywhere]">
                                    {order.gstin}
                                </dd>
                            </>
                        ) : null}
                    </dl>
                ) : null}
            </div>

            <div className="mt-7 flex flex-col gap-3 min-[560px]:flex-row min-[560px]:flex-wrap">
                {ordersHref ? (
                    <Link href={ordersHref} className={shape.primary()}>
                        See it in your orders
                    </Link>
                ) : null}
                <Link
                    href={shopHref}
                    className={ordersHref ? shape.outline : shape.primary()}
                >
                    Back to the shop
                </Link>
            </div>
            <SoldByLine line={soldBy} className="text-site-muted mt-8" />
        </section>
    );
}
