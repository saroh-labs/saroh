import type { LookId } from "@saroh/block-contract";
import Link from "next/link";

import { ORDERS_HREF } from "./hrefs";
import { LinePhoto } from "./line-photo";
import { accountDate, accountMoney } from "./model";
import { OrderAgain } from "./order-again";
import { orderAgainPick } from "./order-again-pick";
import type { TrackLookup } from "./order-track";
import { OrderTrack, trackProblem } from "./order-track";
import { AccountCard, BackLink, buttonClasses, Tag } from "./parts";
import { orderStatusWords } from "./status-words";

/**
 * One order on a page of its own (DEC-142), at `/account/orders/‹ref›`, so
 * an email can link straight to it. Board FTA-Orders C (plan 2026-12-07-001
 * U13): where it is as a step line (the API's Track steps), the items with
 * their photos, then the receipt and help side by side, and Order again,
 * which puts what is still on sale back in the bag and opens it.
 *
 * An order that isn't theirs, or isn't there, says so here, in the
 * account, with the way back; one that couldn't be read says that instead.
 * Neither reads as the other.
 */
export function AccountOrderPage({
    lookup,
    businessName,
    messagesHref,
    ordersTab,
    look,
    bagSite = null,
}: {
    lookup: TrackLookup;
    businessName: string;
    /** The account's Messages (A13); null hides the button. */
    messagesHref: string | null;
    /** This business shows the Orders tab, so there is a list to go back to. */
    ordersTab: boolean;
    /** The site's look (DEC-172): the stage in the customer's words. */
    look?: LookId;
    /** The bag's key while the shop takes orders; null hides Order again. */
    bagSite?: string | null;
}) {
    const back = ordersTab ? (
        <BackLink href={ORDERS_HREF}>Orders</BackLink>
    ) : (
        <BackLink href="/account">Home</BackLink>
    );
    if (!lookup.ok) {
        const missing = lookup.reason === "missing";
        return (
            <div className="grid gap-1.5">
                {back}
                <AccountCard
                    labelledBy="account-order"
                    title={missing ? "Order not found" : "Order"}
                    lead={
                        <span role={missing ? undefined : "status"}>
                            {trackProblem(lookup.reason)}
                        </span>
                    }
                />
            </div>
        );
    }
    const { order } = lookup;
    const pick = orderAgainPick(order.lines);
    const canAgain = bagSite !== null && pick.items.length > 0;
    return (
        <div className="grid gap-3.5">
            <div className="grid gap-1.5">
                {back}
                <AccountCard
                    labelledBy="account-order"
                    title={`Order #${order.number}`}
                    lead={
                        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                            <Tag
                                tone={
                                    order.state === "open" ? "accent" : "quiet"
                                }
                            >
                                {look ? orderStatusWords(order) : order.status}
                            </Tag>
                            <span>
                                {[
                                    `Placed ${accountDate(order.placedAt)}`,
                                    order.state === "refunded"
                                        ? "Refunded"
                                        : null,
                                    order.fulfilment,
                                ]
                                    .filter(Boolean)
                                    .join(" · ")}
                            </span>
                        </span>
                    }
                >
                    <div className="mt-3">
                        <OrderTrack
                            order={order}
                            canMessage={messagesHref !== null}
                            line
                            receipt={false}
                        />
                    </div>
                </AccountCard>
            </div>

            <AccountCard
                labelledBy="account-order-items"
                title="Items"
                actions={
                    canAgain ? (
                        <OrderAgain
                            site={bagSite}
                            pick={pick}
                            className={buttonClasses(true)}
                        />
                    ) : undefined
                }
            >
                <ul className="m-0 mt-2 list-none p-0">
                    {order.lines.map((line, i) => (
                        <li
                            key={`${line.name}-${i}`}
                            className="border-site-border flex items-center gap-3 border-t py-3"
                        >
                            <LinePhoto photo={line.photo} />
                            <span className="min-w-0 flex-1">
                                <span className="text-site-fg block break-words text-[15px] font-semibold leading-snug">
                                    {line.name}
                                </span>
                                <span className="text-site-body block text-[13.5px]">
                                    {line.kind === "product" &&
                                    line.offered === false
                                        ? `Quantity ${line.quantity} · Not sold here any more`
                                        : `Quantity ${line.quantity}`}
                                </span>
                            </span>
                        </li>
                    ))}
                </ul>
                <p className="text-site-fg m-0 flex justify-between gap-3 pt-1 text-[15px] font-semibold">
                    <span>Total</span>
                    <span className="tabular-nums">
                        {accountMoney(order.total, order.currency)}
                    </span>
                </p>
            </AccountCard>

            {order.receipt || messagesHref ? (
                <div className="grid gap-3.5 md:grid-cols-2">
                    {order.receipt ? (
                        <AccountCard
                            labelledBy="account-order-receipt"
                            title="Receipt"
                            lead="The receipt for this order, to keep or print."
                            actions={
                                <Link
                                    href={`/account/receipts/${encodeURIComponent(order.receipt)}`}
                                    className={buttonClasses(false)}
                                >
                                    See the receipt
                                </Link>
                            }
                        />
                    ) : null}
                    {messagesHref ? (
                        <AccountCard
                            labelledBy="account-order-help"
                            title="Something wrong with it?"
                            lead={`${businessName} reads every message.`}
                            actions={
                                <Link
                                    href={messagesHref}
                                    className={buttonClasses(false)}
                                >
                                    Send a message
                                </Link>
                            }
                        />
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}
