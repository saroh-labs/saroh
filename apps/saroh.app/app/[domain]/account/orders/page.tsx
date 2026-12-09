import type { Metadata } from "next";
import { notFound } from "next/navigation";

import type { TrackLookup } from "@saroh/site-blocks";
import {
    ACCOUNT_TAB_HREF,
    AccountOrders,
    lookOf,
    reachOf,
} from "@saroh/site-blocks";

import { getAccount, getOrder, getOrders } from "@/lib/account-area";
import { accountTitle, getAccountSite } from "@/lib/account-site";
import { ACCOUNT_PAGE_TITLES } from "@/lib/account-title";
import { getCheckoutOptions } from "@/lib/shop-checkout";
import { getSiteContact } from "@/lib/site-contact";

import { orderAgainItems } from "./actions";

/**
 * The account's Orders (round-2 plan A, A7): every order of the customer's,
 * newest first, and — at `?order=‹ref›` — that order's Track, drawn from
 * the steps the API sends. The layout has already checked the switch and
 * the session. A business that doesn't sell has no Orders tab, and this
 * page is a 404 for it. Each order also has a page of its own
 * (`[orderRef]/page.tsx`, DEC-142).
 */
export function generateMetadata(): Promise<Metadata> {
    return accountTitle(ACCOUNT_PAGE_TITLES.orders);
}

export default async function AccountOrdersPage({
    params,
    searchParams,
}: {
    params: Promise<{ domain: string }>;
    searchParams: Promise<{ order?: string | string[] }>;
}) {
    const [{ domain }, query, lookup] = await Promise.all([
        params,
        searchParams,
        getAccount(),
    ]);
    if (!lookup.ok) return null; // The layout drew the signed-out state.
    const { account } = lookup;
    if (!account.tabs.some((t) => t.key === "orders")) notFound();

    const ref = typeof query.order === "string" ? query.order.trim() : "";
    const [orders, track, site] = await Promise.all([
        getOrders(),
        ref ? getOrder(ref) : Promise.resolve<TrackLookup | null>(null),
        getAccountSite(domain),
    ]);
    // "Go to the shop" only while the shop takes orders (G13).
    const [options, contact] = site?.siteId
        ? await Promise.all([
              getCheckoutOptions(site.siteId).catch(() => null),
              // Call and WhatsApp on an empty list, under a look (FTA-Orders).
              orders.ok && orders.value.length === 0
                  ? getSiteContact(site.siteId).catch(() => null)
                  : null,
          ])
        : [null, null];

    return (
        <AccountOrders
            orders={orders}
            track={track}
            businessName={account.businessName}
            shopHref={options?.canOrder ? "/shop" : null}
            messagesHref={
                account.tabs.some((t) => t.key === "messages")
                    ? ACCOUNT_TAB_HREF.messages
                    : null
            }
            // The look's words for each order's stage (DEC-172, U12).
            look={lookOf(site?.snapshot.site.look)}
            // Order again fills the bag while the shop takes orders (U13).
            bagSite={options?.canOrder ? (site?.siteId ?? null) : null}
            orderAgain={orderAgainItems}
            reach={contact ? reachOf(contact) : null}
        />
    );
}
