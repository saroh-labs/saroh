"use client";

import type { AccountLayout, LookId } from "@saroh/block-contract";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useState } from "react";

import { cn } from "../lib/utils";
import { LOOK_EASE, LOOK_RING } from "../look-header-parts";
import { ACCOUNT_TAB_HREF, currentTab } from "./hrefs";
import { AccountLookSignOut, LOOK_ACCOUNT_TITLE } from "./look-account";
import { accountLookRules } from "./look-account-rules";
import {
    ACCOUNT_MENU_HEADING,
    lookAccountTitle,
    lookTabLabel,
} from "./look-account-words";
import type { AccountTab } from "./model";
import { initials } from "./model";
import { ICON } from "./tab-bar";

/**
 * The account in the layout the owner picked (KTD-8, plan U12; the 5 Dec
 * account boards), for Classic and every look. Only the shell changes:
 * where the tabs stand, and Home's arrangement (`AccountHome`'s
 * `arrangement`); each page's own content is today's.
 *
 * - `menu`: on a desk (1000px up) a side menu with the customer's name and
 *   Sign out at its foot; the tabs in a row from 700px.
 * - `tabs`: the tabs in a row under the header at every width from 700px,
 *   the page one column.
 * - `overview`: `menu`'s side menu; Home as an overview of cards.
 *
 * On a phone every layout has the tabs in a bar at the foot, five at most
 * with labels that never wrap: with six, Your details stands behind the
 * avatar beside the title (audit 15). The bar is the phone's one fixed bar
 * (`data-site-chrome-bar="account"`, which `StickyActions` gives way to)
 * and steps aside while a sheet holds the screen. A phone also has the way
 * back, "← ‹site›", over the title (audit 14); the site's own header, with
 * the bag, stays around the account.
 *
 * Only the tabs the API sent are drawn: Plan is there only when the
 * business sells plans or packs (`site-accounts/account-tabs.ts`).
 */

/** Tabs a phone's bar holds before Your details moves to the avatar. */
export const PHONE_BAR_MAX = 5;

/** The tabs in the phone's bar: Your details leaves first. */
export function phoneBarTabs(tabs: AccountTab[]): AccountTab[] {
    return tabs.length > PHONE_BAR_MAX
        ? tabs.filter((t) => t.key !== "me").slice(0, PHONE_BAR_MAX)
        : tabs;
}

/** Classic's page title, on the site's own scale. */
const CLASSIC_TITLE =
    "font-site-heading text-site-fg text-[calc(2rem*var(--site-heading-scale,1))] font-semibold leading-tight tracking-[-0.02em] min-[700px]:text-[calc(2.75rem*var(--site-heading-scale,1))]";

/** The bar at a phone's foot; hidden while a sheet holds the screen. */
const BAR =
    "bg-site-bg border-site-border font-site-body fixed inset-x-0 bottom-0 z-40 grid border-t pb-[env(safe-area-inset-bottom)] min-[700px]:hidden [html[data-site-bar=none]_&]:hidden";

function Icon({
    tab,
    className,
}: {
    tab: AccountTab["key"];
    className?: string;
}) {
    return (
        <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className={cn("shrink-0", className)}
        >
            <path
                d={ICON[tab]}
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

/** Messages' count, less a visit (as `tab-bar.tsx`). */
function useUnread(current: AccountTab["key"] | null, unreadMessages: number) {
    const [opened, setOpened] = useState<number | null>(null);
    if (current === "messages" && opened !== unreadMessages) {
        setOpened(unreadMessages);
    }
    return opened === unreadMessages ? 0 : unreadMessages;
}

function Dot({ unread }: { unread: number }) {
    return (
        <>
            <span
                aria-hidden="true"
                className="bg-site-accent size-2 shrink-0 rounded-full"
            />
            <span className="sr-only">{`(${unread} new)`}</span>
        </>
    );
}

/** The tabs at a phone's foot: five at most, one line each. */
export function AccountLayoutBar({
    tabs,
    unreadMessages = 0,
}: {
    tabs: AccountTab[];
    unreadMessages?: number;
}) {
    const current = currentTab(usePathname(), tabs);
    const unread = useUnread(current, unreadMessages);
    const shown = phoneBarTabs(tabs);
    return (
        <nav
            aria-label="Account pages"
            data-site-chrome-bar="account"
            data-account-layout-bar=""
            style={{
                gridTemplateColumns: `repeat(${shown.length}, minmax(0, 1fr))`,
            }}
            className={BAR}
        >
            {shown.map((tab) => {
                const on = tab.key === current;
                const dot = tab.key === "messages" && !on && unread > 0;
                return (
                    <Link
                        key={tab.key}
                        href={ACCOUNT_TAB_HREF[tab.key]}
                        aria-current={on ? "page" : undefined}
                        className={cn(
                            "text-site-body aria-[current=page]:text-site-fg relative flex min-h-[58px] min-w-0 cursor-pointer flex-col items-center gap-[3px] pt-[9px] text-[12px] font-semibold active:opacity-80",
                            LOOK_RING,
                            LOOK_EASE,
                        )}
                    >
                        <Icon tab={tab.key} />
                        {/* One line, always (audit 15): cut, never wrapped. */}
                        <span
                            data-tab-label=""
                            className="max-w-full truncate whitespace-nowrap px-0.5"
                        >
                            {lookTabLabel(tab)}
                        </span>
                        {dot ? (
                            <span className="absolute right-[calc(50%-18px)] top-2 flex">
                                <Dot unread={unread} />
                            </span>
                        ) : null}
                    </Link>
                );
            })}
        </nav>
    );
}

/**
 * The tabs from 700px: a row (`tabs` at every width; `menu` and
 * `overview` until a desk), or the side menu on a desk with the customer's
 * name over it and Sign out at its foot.
 */
function LayoutTabs({
    layout,
    tabs,
    name,
    email,
    unreadMessages,
    signOut,
}: {
    layout: AccountLayout;
    tabs: AccountTab[];
    name: string | null;
    email: string | null;
    unreadMessages: number;
    signOut?: ReactNode;
}) {
    const current = currentTab(usePathname(), tabs);
    const unread = useUnread(current, unreadMessages);
    const side = layout !== "tabs";
    const sideOnly = side ? "min-[1000px]:block" : undefined;
    return (
        <nav
            aria-label="Account pages"
            data-account-layout-tabs={layout}
            className={cn(
                "min-w-0 max-[699px]:hidden",
                side && "min-[1000px]:sticky min-[1000px]:top-28",
            )}
        >
            {side && (name || email) ? (
                <p
                    data-account-who=""
                    className="text-site-body mb-4 hidden text-[14px] leading-snug min-[1000px]:block"
                >
                    {name ? (
                        <b className="text-site-fg block font-semibold">
                            {name}
                        </b>
                    ) : null}
                    {email ? (
                        <span className="block truncate">{email}</span>
                    ) : null}
                </p>
            ) : (
                <p
                    className={cn(
                        "text-site-muted mb-4 hidden text-[12px] font-semibold uppercase tracking-[0.16em]",
                        sideOnly,
                    )}
                >
                    {ACCOUNT_MENU_HEADING}
                </p>
            )}
            <div
                className={cn(
                    "border-site-border flex min-w-0 items-center gap-6 overflow-x-auto border-b [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
                    side &&
                        "min-[1000px]:flex-col min-[1000px]:items-stretch min-[1000px]:gap-1 min-[1000px]:overflow-visible min-[1000px]:border-b-0",
                )}
            >
                {tabs.map((tab) => {
                    const on = tab.key === current;
                    const dot = tab.key === "messages" && !on && unread > 0;
                    return (
                        <Link
                            key={tab.key}
                            href={ACCOUNT_TAB_HREF[tab.key]}
                            aria-current={on ? "page" : undefined}
                            className={cn(
                                "text-site-body hover:text-site-fg aria-[current=page]:text-site-fg relative inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap text-[15px] aria-[current=page]:font-semibold aria-[current=page]:shadow-[inset_0_-2px_0_hsl(var(--site-accent))]",
                                side &&
                                    "min-[1000px]:rounded-site-s min-[1000px]:aria-[current=page]:bg-site-surface min-[1000px]:gap-3 min-[1000px]:px-3 min-[1000px]:aria-[current=page]:shadow-none",
                                LOOK_RING,
                                LOOK_EASE,
                            )}
                        >
                            {side ? (
                                <Icon
                                    tab={tab.key}
                                    className="hidden min-[1000px]:block"
                                />
                            ) : null}
                            {side ? (
                                <>
                                    <span className="min-[1000px]:hidden">
                                        {lookTabLabel(tab)}
                                    </span>
                                    <span className="hidden min-[1000px]:inline">
                                        {tab.label}
                                    </span>
                                </>
                            ) : (
                                lookTabLabel(tab)
                            )}
                            {dot ? <Dot unread={unread} /> : null}
                        </Link>
                    );
                })}
            </div>
            {side && signOut ? (
                <div className="border-site-border mt-4 hidden border-t pt-3 min-[1000px]:block">
                    {signOut}
                </div>
            ) : null}
        </nav>
    );
}

/**
 * The page's one heading, with the way back over it on a phone and, when
 * Your details left the phone's bar, the avatar beside it.
 */
function LayoutTitle({
    look,
    businessName,
    tabs,
    name,
    email,
    greeting,
    title,
}: {
    look?: LookId;
    businessName: string;
    tabs: AccountTab[];
    name: string | null;
    email: string | null;
    greeting: string;
    title?: string;
}) {
    const pathname = usePathname();
    const words = title
        ? { text: title, name: null }
        : lookAccountTitle({
              pathname,
              tabs,
              name,
              look: look ?? "folio",
              greeting,
          });
    const me = tabs.find((t) => t.key === "me");
    const avatar = me && phoneBarTabs(tabs).length < tabs.length ? me : null;
    return (
        <>
            <Link
                href="/"
                data-account-back=""
                className={cn(
                    "text-site-body hover:text-site-fg mb-3 inline-flex min-h-11 items-center gap-2 text-[15px] font-medium min-[700px]:hidden",
                    LOOK_RING,
                )}
            >
                <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                    className="shrink-0"
                >
                    <path
                        d="M19 12H5M11 6l-6 6 6 6"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
                {businessName}
            </Link>
            <div className="flex items-start justify-between gap-4">
                <h1
                    className={cn(
                        "m-0 min-w-0 [text-wrap:balance]",
                        look ? LOOK_ACCOUNT_TITLE[look] : CLASSIC_TITLE,
                    )}
                >
                    {words.text}
                    {words.name ? <>{words.name}.</> : null}
                </h1>
                {avatar ? (
                    <Link
                        href={ACCOUNT_TAB_HREF.me}
                        aria-label={avatar.label}
                        aria-current={
                            currentTab(pathname, tabs) === "me"
                                ? "page"
                                : undefined
                        }
                        data-account-avatar=""
                        className={cn(
                            "bg-site-surface border-site-rule text-site-fg aria-[current=page]:ring-site-accent grid size-11 shrink-0 place-items-center rounded-full border text-[14px] font-semibold aria-[current=page]:ring-2 min-[700px]:hidden",
                            LOOK_RING,
                        )}
                    >
                        <span aria-hidden="true">
                            {initials(name, email ?? "")}
                        </span>
                    </Link>
                ) : null}
            </div>
        </>
    );
}

/**
 * The account's frame in a layout. `tabs` is empty while signed out (the
 * sign-in page) or when the account couldn't be read. `title` false: the
 * page draws its own heading (sign-in `beside`).
 */
export function AccountLayoutFrame({
    layout,
    look,
    businessName,
    tabs,
    name = null,
    email = null,
    unreadMessages = 0,
    greeting,
    title,
    signOut,
    children,
}: {
    layout: AccountLayout;
    /** The site's look; absent is Classic. */
    look?: LookId;
    businessName: string;
    tabs: AccountTab[];
    name?: string | null;
    email?: string | null;
    unreadMessages?: number;
    greeting: string;
    title?: string | false;
    signOut?: () => Promise<{ ok: boolean }>;
    children: ReactNode;
}) {
    const signedIn = tabs.length > 0;
    const side = signedIn && layout !== "tabs";
    return (
        <div
            data-account-layout={layout}
            {...(look ? { "data-account-look": look } : {})}
            className="font-site-body text-site-body"
        >
            {look ? <style>{accountLookRules(look)}</style> : null}
            <div
                className={cn(
                    "max-w-site-content mx-auto px-[var(--site-page-margin,18px)] pb-[calc(var(--site-section-padding,48px)*0.75)] pt-5 min-[700px]:pt-10",
                    layout === "tabs" && "max-w-[860px]",
                )}
            >
                <div
                    className={cn(
                        side &&
                            "min-[1000px]:grid min-[1000px]:grid-cols-[220px_minmax(0,1fr)] min-[1000px]:items-start min-[1000px]:gap-16",
                    )}
                >
                    {signedIn ? (
                        <LayoutTabs
                            layout={layout}
                            tabs={tabs}
                            name={name}
                            email={email}
                            unreadMessages={unreadMessages}
                            signOut={
                                signOut ? (
                                    <AccountLookSignOut signOut={signOut} />
                                ) : undefined
                            }
                        />
                    ) : null}
                    <main
                        data-site-page=""
                        data-account-body=""
                        className={cn(
                            "min-w-0",
                            signedIn && "min-[700px]:pt-10",
                            side && "min-[1000px]:pt-0",
                        )}
                    >
                        {title === false ? (
                            children
                        ) : (
                            <>
                                <LayoutTitle
                                    look={look}
                                    businessName={businessName}
                                    tabs={tabs}
                                    name={name}
                                    email={email}
                                    greeting={greeting}
                                    title={title}
                                />
                                <div className="mt-6 min-[700px]:mt-10">
                                    {children}
                                </div>
                            </>
                        )}
                    </main>
                </div>
            </div>
            {signedIn ? (
                <>
                    {/* Room for the bar where no `StickyActions` leaves it
                        (a Classic site's chrome); it sets `data-site-bar`. */}
                    <div
                        aria-hidden="true"
                        className="h-[72px] min-[700px]:hidden [html[data-site-bar]_&]:hidden"
                    />
                    <AccountLayoutBar
                        tabs={tabs}
                        unreadMessages={unreadMessages}
                    />
                </>
            ) : null}
        </div>
    );
}
