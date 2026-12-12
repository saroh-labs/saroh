"use client";

import type {
    AccountLayout,
    LookId,
    SignInLayout,
    SiteChrome,
} from "@saroh/block-contract";

import { AccountHome } from "./account/account-home";
import { AccountLayoutFrame } from "./account/account-layout";
import type { SignInApi, SignInOptions } from "./account/api";
import { LookSignIn } from "./account/look-sign-in";
import type {
    AccountHome as AccountHomeData,
    AccountView,
} from "./account/model";
import { SignInBeside } from "./account/sign-in-beside";
import {
    SAMPLE_POSTS,
    SAMPLE_REACH,
    SAMPLE_VISIT,
} from "./block-fixture-preview";
import { SiteFooter, SiteHeader } from "./site-chrome";
import type { SiteContact } from "./site-footer-contact";
import { SITE_PRIMARY_ACTIONS } from "./site-primary-action";

/**
 * The Brand panel's pictures (layout-library plan U9): the site's header,
 * footer and customer account drawn by their real components with sample
 * words, never a real business's or customer's, as `BlockFixturePreview`
 * draws a block. Decoration: nothing here sends anything.
 */

const SAMPLE_NAME = "Northwind Studio";

const SAMPLE_MENU = [
    { label: "Home", href: "/" },
    { label: "Classes", href: "/classes" },
    { label: "About", href: "/about" },
];

/** The contact fixture's reserved number and address (`SAMPLE_VISIT`). */
export const SAMPLE_CONTACT: SiteContact = {
    phone: SAMPLE_REACH.phone ?? null,
    email: SAMPLE_REACH.email ?? null,
    address: null,
    places: [
        {
            name: null,
            address: SAMPLE_VISIT.address ?? "",
            hours: SAMPLE_VISIT.hours,
        },
    ],
    social: SAMPLE_REACH.whatsapp
        ? [{ network: "whatsapp", url: SAMPLE_REACH.whatsapp }]
        : [],
    timeZone: SAMPLE_VISIT.timezone,
};

/** The hour every picture is drawn at, so it is the same on every machine. */
const NOW = new Date("2026-10-20T06:00:00Z");

/** The site's header or footer in a layout, with sample words. */
export function ChromeFixturePreview({
    part,
    chrome,
    look,
}: {
    part: "header" | "footer";
    chrome?: SiteChrome;
    look?: LookId;
}) {
    const action = { kind: "book" as const, ...SITE_PRIMARY_ACTIONS.book };
    return part === "header" ? (
        <SiteHeader
            name={SAMPLE_NAME}
            navigation={SAMPLE_MENU}
            action={action}
            look={look}
            contact={SAMPLE_CONTACT}
            chrome={chrome}
        />
    ) : (
        <SiteFooter
            footer={null}
            name={SAMPLE_NAME}
            look={look}
            action={action}
            contact={SAMPLE_CONTACT}
            chrome={chrome}
            now={NOW}
        />
    );
}

/** A sample customer with a booking, an order and a plan. */
export const SAMPLE_ACCOUNT: AccountView = {
    name: "Asha Kumar",
    email: "asha@example.com",
    phone: null,
    businessName: SAMPLE_NAME,
    tabs: [
        { key: "home", label: "Home" },
        { key: "bookings", label: "Bookings" },
        { key: "orders", label: "Orders" },
        { key: "plan", label: "Plan" },
        { key: "me", label: "Your details" },
    ],
    offers: { appointments: true, orders: true, plans: true },
    bookingsLabel: "Bookings",
    healthNotes: false,
    unreadMessages: 0,
};

export const SAMPLE_ACCOUNT_HOME: AccountHomeData = {
    nextBooking: {
        ok: true,
        value: {
            ref: "bk_sample",
            service: "Morning class",
            startAt: "2026-10-21T07:00:00.000Z",
            endAt: "2026-10-21T08:00:00.000Z",
            // A sample, so no edition's zone: 7 in the morning anywhere.
            timezone: "UTC",
            staff: null,
            online: false,
        },
    },
    classes: { ok: true, value: null },
    orders: {
        ok: true,
        value: [
            {
                ref: "ord_sample",
                number: "1042",
                placedAt: "2026-10-19T13:12:00.000Z",
                total: "560.00",
                currency: "INR",
                open: true,
                status: "Preparing",
                fulfilment: "Pick-up",
                items: [{ name: "Gift card", quantity: 1 }],
                moreItems: 0,
            },
        ],
    },
    plan: {
        ok: true,
        value: {
            ref: "sub_sample",
            name: "Monthly unlimited",
            price: "2400.00",
            currency: "INR",
            interval: "month",
            status: "ACTIVE",
            renewsAt: "2026-11-01T00:00:00.000Z",
            pausedUntil: null,
            endsAt: null,
        },
    },
};

const NOTHING = () => Promise.resolve({ ok: false as const });
const NO_API = {
    payInvoice: NOTHING,
    leaveLine: NOTHING,
} as unknown as Parameters<typeof AccountHome>[0]["api"];
const NO_SIGN_IN = {
    requestCode: NOTHING,
    verifyCode: NOTHING,
} as unknown as SignInApi;
const SIGN_IN_OPTIONS: SignInOptions = {
    businessName: SAMPLE_NAME,
    phone: null,
    challenge: { required: false, siteKey: null },
};
const SIGN_IN_LEAD = "Sign in to see your bookings and orders.";
const SAMPLE_PHOTO = SAMPLE_POSTS.find((p) => p.image)?.image ?? null;

/**
 * The customer account in a layout, signed in with the sample customer;
 * or, with `signIn`, the sign-in page in its layout.
 */
export function AccountFixturePreview({
    layout,
    signIn,
    look,
}: {
    layout: AccountLayout;
    signIn?: SignInLayout;
    look?: LookId;
}) {
    if (signIn) {
        const beside = signIn === "beside";
        return (
            <AccountLayoutFrame
                layout={layout}
                look={look}
                businessName={SAMPLE_NAME}
                tabs={[]}
                greeting=""
                title={beside ? false : "Sign in"}
            >
                {beside ? (
                    <SignInBeside
                        look={look}
                        businessName={SAMPLE_NAME}
                        photo={SAMPLE_PHOTO}
                        options={SIGN_IN_OPTIONS}
                        api={NO_SIGN_IN}
                        lead={SIGN_IN_LEAD}
                    />
                ) : (
                    <LookSignIn
                        look={look}
                        options={SIGN_IN_OPTIONS}
                        api={NO_SIGN_IN}
                        lead={SIGN_IN_LEAD}
                    />
                )}
            </AccountLayoutFrame>
        );
    }
    return (
        <AccountLayoutFrame
            layout={layout}
            look={look}
            businessName={SAMPLE_NAME}
            tabs={SAMPLE_ACCOUNT.tabs}
            name={SAMPLE_ACCOUNT.name}
            email={SAMPLE_ACCOUNT.email}
            greeting="Good morning"
        >
            <AccountHome
                account={SAMPLE_ACCOUNT}
                home={SAMPLE_ACCOUNT_HOME}
                api={NO_API}
                now="2026-10-20T06:00:00.000Z"
                look={look}
                arrangement={layout === "overview" ? "overview" : undefined}
            />
        </AccountLayoutFrame>
    );
}
