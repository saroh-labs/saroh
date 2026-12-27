import type { Metadata } from "next";
import { notFound } from "next/navigation";

import type { SignInOptions } from "@saroh/site-blocks";
import { ACCOUNT_TAB_HREF, AccountBookingsTab } from "@saroh/site-blocks";

import {
    leaveBatch,
    takeBatchPlace,
} from "@/app/[domain]/book/batches/actions";
import {
    getAccount,
    getBookings,
    getCourses,
    getWaitlist,
} from "@/lib/account-area";
import {
    accountDoors,
    accountTitle,
    businessPlace,
    getAccountSite,
} from "@/lib/account-site";
import { ACCOUNT_PAGE_TITLES } from "@/lib/account-title";
import { readBatchStanding } from "@/lib/batch-standing";
import { getSignInOptions } from "@/lib/sign-in";

import {
    bookVisit,
    cancelBooking,
    leaveLine,
    moveBooking,
    moveTimes,
    payBookingNow,
    visitTimes,
} from "./actions";

/**
 * The account's Bookings (round-2 plan A, A6): Coming up, Past and
 * Cancelled, a treatment's visits, and the customer's own Move and Cancel.
 * `?move=‹ref›` or `?cancel=‹ref›` (Home's next booking) opens that sheet.
 * The layout has already checked the switch and the session. A business
 * that takes no bookings has no Bookings tab, and this page is a 404 for it.
 * Their places in a class's line and their courses sit here too, and each
 * booking has a page of its own (`[bookingRef]/page.tsx`, DEC-142).
 */
export function generateMetadata(): Promise<Metadata> {
    return accountTitle(ACCOUNT_PAGE_TITLES.bookings);
}

function one(value: string | string[] | undefined): string | null {
    const text = typeof value === "string" ? value.trim() : "";
    return text && text.length <= 64 ? text : null;
}

export default async function AccountBookingsPage({
    params,
    searchParams,
}: {
    params: Promise<{ domain: string }>;
    searchParams: Promise<{
        move?: string | string[];
        cancel?: string | string[];
    }>;
}) {
    const [{ domain }, query, lookup] = await Promise.all([
        params,
        searchParams,
        getAccount(),
    ]);
    if (!lookup.ok) return null; // The layout drew the signed-out state.
    const { account } = lookup;
    const tab = account.tabs.find((t) => t.key === "bookings");
    if (!tab) notFound();

    const site = await getAccountSite(domain);
    const [bookings, waitlist, courses, options, doors, where, batches] =
        await Promise.all([
            getBookings(),
            // Their places in a class's line, and their courses (DEC-142).
            getWaitlist(),
            getCourses(),
            // The business's public phone, for "Call"; never blocks the page.
            getSignInOptions().catch((): SignInOptions | null => null),
            // The ways in when nothing is booked: Book, Shop (U13).
            accountDoors(site?.siteId),
            // Each row's "where" (U13); never blocks the page.
            businessPlace(site?.siteId).catch(() => null),
            // A batch place held for them (DEC-315); never blocks the page.
            readBatchStanding().catch(() => null),
        ]);
    const move = one(query.move);
    const cancel = one(query.cancel);

    return (
        <AccountBookingsTab
            bookings={bookings}
            businessName={account.businessName}
            phone={options?.phone ?? null}
            api={{
                moveTimes,
                move: moveBooking,
                cancel: cancelBooking,
                visitTimes,
                bookVisit,
                pay: payBookingNow,
            }}
            initial={
                move
                    ? { kind: "move", ref: move }
                    : cancel
                      ? { kind: "cancel", ref: cancel }
                      : null
            }
            waitlist={waitlist}
            courses={courses}
            leaveLine={leaveLine}
            batchHeld={{
                standing: batches?.ok ? batches.value : null,
                take: takeBatchPlace,
                leave: leaveBatch,
            }}
            now={new Date().toISOString()}
            where={where}
            bookHref={doors.bookHref}
            shopHref={doors.shopHref}
            messagesHref={
                account.tabs.some((t) => t.key === "messages")
                    ? ACCOUNT_TAB_HREF.messages
                    : null
            }
        />
    );
}
