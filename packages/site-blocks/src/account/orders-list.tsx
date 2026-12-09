"use client";

import type { LookId } from "@saroh/block-contract";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import type { BusinessReach } from "../reach-links";
import { orderHref } from "./details-model";
import { ORDERS_HREF, trackHref } from "./hrefs";
import { LinePhoto } from "./line-photo";
import type { AccountOrder, Block } from "./model";
import { accountDate, accountMoney, orderLine, orderTitle } from "./model";
import { OrderAgain } from "./order-again";
import type { OrderAgainPick } from "./order-again-pick";
import {
    AccountCard,
    AccountRow,
    buttonClasses,
    rowLink,
    smallButton,
    Tag,
    Unavailable,
} from "./parts";
import { orderStatusWords } from "./status-words";
import type { TrackLookup } from "./track-sheet";
import { TrackSheet } from "./track-sheet";

/**
 * The account's Orders tab (round-2 plan A, A7; Saroh Customer Site
 * design): every order, newest first, each with where it is — the step
 * its own fulfilment type is at, or how it ended. An order on its way has
 * Track; a finished one has Details, the same sheet with its receipt.
 *
 * The open order lives in the address (`?order=‹ref›`), so Track can be
 * linked to, and Back closes it. The site's server reads it; this draws.
 * Each order also has a page of its own (`/account/orders/‹ref›`, DEC-142),
 * which its title links to and its emails open.
 *
 * Under a look, board FTA-Orders C (plan 2026-12-07-001 U13): each row is
 * one target to the order's page, with its first item's photo, and a
 * finished order has Order again beside Details. Classic keeps its rows
 * (pinned) and gains Order again on a finished order. With none yet, a
 * look also asks about an order placed by phone, with Call and WhatsApp
 * beside Send a message (board FTA-Orders "No orders yet").
 */

// Kept here for the callers that read them from the Orders tab.
export { ORDERS_HREF, trackHref };

export function AccountOrders({
    orders,
    track,
    businessName,
    shopHref,
    messagesHref,
    look,
    bagSite = null,
    orderAgain,
    reach = null,
}: {
    orders: Block<AccountOrder[]>;
    /** The order whose Track is open, or null. */
    track: TrackLookup | null;
    businessName: string;
    /** The shop, while it takes orders (G13); null hides the button. */
    shopHref: string | null;
    messagesHref: string | null;
    /** The site's look (DEC-172): its words for each order's stage. */
    look?: LookId;
    /** The bag's key while the shop takes orders; null: no Order again. */
    bagSite?: string | null;
    /** Reads an order's lines still on sale (the site's server action). */
    orderAgain?: (ref: string) => Promise<OrderAgainPick | null>;
    /** The business's phone and WhatsApp, for an empty list under a look. */
    reach?: BusinessReach | null;
}) {
    const router = useRouter();
    const shop = shopHref ? (
        <Link href={shopHref} className={buttonClasses(true)}>
            Go to the shop
        </Link>
    ) : undefined;
    // Under a look, an empty list asks about an order placed by phone.
    const ask = Boolean(
        look && (reach?.phone ?? reach?.whatsapp ?? messagesHref),
    );
    const askWays = ask ? (
        <>
            {reach?.phone ? (
                <a href={`tel:${reach.phone}`} className={buttonClasses(false)}>
                    Call
                </a>
            ) : null}
            {reach?.whatsapp ? (
                <a
                    href={reach.whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonClasses(false)}
                >
                    WhatsApp
                </a>
            ) : null}
        </>
    ) : null;

    return (
        <div className="grid gap-3.5">
            {orders.ok ? (
                <AccountCard
                    labelledBy="account-orders-list"
                    title="Orders"
                    sub={String(orders.value.length)}
                    lead={
                        orders.value.length === 0
                            ? `No orders yet. What you buy from ${businessName} shows here, with where it is.${ask ? " Looking for an order you placed by phone? Ask the team." : ""}`
                            : undefined
                    }
                    actions={
                        orders.value.length === 0 && (messagesHref || ask) ? (
                            <>
                                {shop}
                                {askWays}
                                {messagesHref ? (
                                    <Link
                                        href={messagesHref}
                                        className={buttonClasses(!shop)}
                                    >
                                        Send a message
                                    </Link>
                                ) : null}
                            </>
                        ) : (
                            shop
                        )
                    }
                >
                    {orders.value.map((order) => {
                        const again =
                            !order.open && bagSite && orderAgain ? (
                                <OrderAgain
                                    site={bagSite}
                                    load={() => orderAgain(order.ref)}
                                    label="Order again"
                                    ariaLabel={`Order #${order.number} again`}
                                    className={smallButton}
                                />
                            ) : undefined;
                        return look ? (
                            <OrderListRow
                                key={order.ref}
                                order={order}
                                again={again}
                            />
                        ) : (
                            <OrderRow
                                key={order.ref}
                                order={order}
                                again={again}
                            />
                        );
                    })}
                </AccountCard>
            ) : (
                <AccountCard labelledBy="account-orders-list" title="Orders">
                    <Unavailable what="Orders" />
                </AccountCard>
            )}
            <TrackSheet
                track={track}
                businessName={businessName}
                messagesHref={messagesHref}
                onClose={() => router.replace(ORDERS_HREF, { scroll: false })}
            />
        </div>
    );
}

/**
 * One order: its title, when and how much, its tag and Track. Home, as the
 * design draws it, gives only an order on its way a button (`details`
 * false); the Orders tab gives a finished one Details too.
 */
export function OrderRow({
    order,
    details = true,
    look,
    again,
}: {
    order: AccountOrder;
    details?: boolean;
    /**
     * Under a look the tag says the stage in the customer's words, one
     * mapping for every look (`status-words.ts`): a pick-up is never "on
     * its way". Classic keeps the API's word.
     */
    look?: LookId;
    /** Order again, on a finished order (U13). */
    again?: ReactNode;
}) {
    const button = order.open || details;
    return (
        <AccountRow
            title={orderTitle(order)}
            // The order's own page (DEC-142); Track still opens the sheet.
            href={orderHref(order.ref)}
            sub={orderLine(order)}
            tag={
                <Tag tone={order.open ? "accent" : "quiet"}>
                    {look ? orderStatusWords(order) : order.status}
                </Tag>
            }
            actions={
                button || again ? (
                    <>
                        {button ? <OrderButton order={order} /> : null}
                        {again}
                    </>
                ) : undefined
            }
        />
    );
}

/**
 * One order under a look (board C, U13): the row is one target to the
 * order's page, with its first item's photo, what was in it, when and how
 * much, and where it is; Track or Details and Order again sit beside it.
 */
function OrderListRow({
    order,
    again,
}: {
    order: AccountOrder;
    again?: ReactNode;
}) {
    const items = order.items
        .map((i) => (i.quantity > 1 ? `${i.name} × ${i.quantity}` : i.name))
        .join(", ");
    const more = order.moreItems > 0 ? ` and ${order.moreItems} more` : "";
    return (
        <div className="grid gap-x-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
            <Link href={orderHref(order.ref)} className={rowLink}>
                <LinePhoto photo={order.items[0]?.photo} />
                <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold leading-snug">
                        Order #{order.number}
                    </span>
                    {items ? (
                        <span className="text-site-body mt-0.5 block break-words text-[13.5px] leading-normal">
                            {items}
                            {more}
                        </span>
                    ) : null}
                    <span className="text-site-body block text-[13.5px] leading-normal">
                        {accountDate(order.placedAt)},{" "}
                        {accountMoney(order.total, order.currency)}
                    </span>
                </span>
                <Tag tone={order.open ? "accent" : "quiet"}>
                    {orderStatusWords(order)}
                </Tag>
            </Link>
            <span className="flex flex-wrap gap-2 pb-3 md:justify-end md:pb-0">
                <OrderButton order={order} />
                {again}
            </span>
        </div>
    );
}

function OrderButton({ order }: { order: AccountOrder }) {
    return (
        <Link
            href={trackHref(order.ref)}
            scroll={false}
            className={smallButton}
            aria-label={`${order.open ? "Track" : "Details of"} order #${order.number}`}
        >
            {order.open ? "Track" : "Details"}
        </Link>
    );
}
