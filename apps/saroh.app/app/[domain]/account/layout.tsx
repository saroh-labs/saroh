import type { Metadata } from "next";
import { notFound } from "next/navigation";

import type { LookId, SiteAccountStyle } from "@saroh/block-contract";
import { accountOf } from "@saroh/block-contract";
import type { SignInOptions } from "@saroh/site-blocks";
import {
    AccountCard,
    AccountEntry,
    AccountHeader,
    AccountLayoutFrame,
    AccountLookFrame,
    AccountsOffNote,
    AccountTabBar,
    greetingWords,
    lookOf,
    LookSignIn,
    SignInBeside,
} from "@saroh/site-blocks";

import { accountAreaOn, getAccount } from "@/lib/account-area";
import { getAccountSite } from "@/lib/account-site";
import { accountMetadata } from "@/lib/account-title";
import { getBookingPage } from "@/lib/booking-page";
import { getSiteForPage } from "@/lib/publication";
import { getSignInOptions } from "@/lib/sign-in";

import {
    loadSignInOptions,
    requestPhoneSignInCode,
    requestSignInCode,
    signOut,
    verifyPhoneSignInCode,
    verifySignInCode,
} from "./actions";

/**
 * The customer's account on a merchant's site (round-2 plan A, A5; ADR-011):
 * `/account` and the pages under it, in the site's palette under the
 * design's compact header (the business's letter back to the site and the
 * tab's title; DEC-073 #10) instead of the site's header and footer.
 *
 * One layout at every width (DEC-142, DEC-229): the header, the account's
 * tabs, then the page. On a phone the tabs are the bar fixed to the foot of
 * the screen; from tablet width up they are a row under the header, and the
 * page has room for two columns; on a desk (1024px up) they are the side
 * menu beside the page. The order in the page is the same.
 *
 * Switched off (`SITE_ACCOUNT_AREA`), every account page is a 404. Signed
 * out, the page asks the visitor to sign in, and the sheet keeps them on
 * the page that asked (UX-052): `/account/messages` opens their messages,
 * and an email's link to one order opens that order. The API decides which
 * tabs this business shows; a tab appears only once its page exists.
 *
 * Private to the customer: never indexed, never cached, and a pasted link
 * shows the business's name alone (`accountMetadata`).
 */
export async function generateMetadata({
    params,
}: {
    params: Promise<{ domain: string }>;
}): Promise<Metadata> {
    const { domain } = await params;
    const site = await getAccountSite(domain);
    // Titles name the business and never the customer (DEC-142).
    return accountMetadata(site?.snapshot.site.name ?? "");
}

/**
 * The page's column: a phone's width, and room for two columns beyond it.
 * Each `<main>` is marked `data-site-page`, which puts the account inside
 * the site's craft layer (`site-blocks/site-craft.ts`): the site's heading
 * face, balanced lines, its focus ring and its one curve, under the
 * account's own classes.
 */
const COLUMN =
    "mx-auto w-full max-w-[640px] px-[18px] md:max-w-[960px] md:px-6";

export default async function AccountLayout({
    params,
    children,
}: {
    params: Promise<{ domain: string }>;
    children: React.ReactNode;
}) {
    const { domain } = await params;
    if (!accountAreaOn()) {
        // The middleware answers `/account` with a 404 first while the
        // area is off, so this is reached only without it (a preview).
        // Classic: a 404 here too. A look says what the site does instead
        // (DEC-172, plan U12), so the page never reads as broken.
        const off = await getSiteForPage(domain);
        const offLook = off ? lookOf(off.snapshot.site.look) : undefined;
        if (!off || !offLook) notFound();
        return (
            <AccountLookFrame
                look={offLook}
                businessName={off.snapshot.site.name}
                tabs={[]}
                greeting=""
                title="Your account"
            >
                <AccountsOffNote />
            </AccountLookFrame>
        );
    }
    const [site, lookup] = await Promise.all([
        getSiteForPage(domain),
        getAccount(),
    ]);
    if (!site) notFound();
    const businessName = site.snapshot.site.name;

    // The owner's account layout (KTD-8): the shell they picked, in Classic
    // or the look. None: today's account, below, exactly as before.
    const accountStyle = accountOf(site.snapshot.site.style?.account);
    if (accountStyle) {
        const shared = site.snapshot.site.socialImage?.url ??
            site.snapshot.site.socialImageUrl;
        return (
            <LayoutAccount
                style={accountStyle}
                look={lookOf(site.snapshot.site.look)}
                siteId={site.siteId}
                businessName={businessName}
                photo={shared?.trim() ? shared.trim() : null}
                lookup={lookup}
            >
                {children}
            </LayoutAccount>
        );
    }

    // Folio, Quiet or Live (DEC-172, plan U12): the account inside the
    // site's own header and footer, in the look. Absent: Classic, below,
    // exactly as before.
    const look = lookOf(site.snapshot.site.look);
    if (look) {
        return (
            <LookAccount
                look={look}
                siteId={site.siteId}
                businessName={businessName}
                lookup={lookup}
            >
                {children}
            </LookAccount>
        );
    }

    if (!lookup.ok) {
        return (
            <>
                <AccountHeader
                    businessName={businessName}
                    title={
                        lookup.reason === "signed-out"
                            ? "Sign in"
                            : "Your account"
                    }
                />
                <main
                    data-site-page=""
                    className={`${COLUMN} pb-6 pt-4 md:pb-12`}
                >
                    <div className="md:max-w-[560px]">
                        {lookup.reason === "signed-out" ? (
                            <AccountCard
                                labelledBy="account-signed-out"
                                title="Sign in to your account"
                                lead={`Sign in to see your bookings, orders, messages and receipts with ${businessName}. We'll send you a one-time code.`}
                                actions={
                                    <AccountEntry
                                        variant="page"
                                        customer={null}
                                        businessName={businessName}
                                        api={{
                                            requestCode: requestSignInCode,
                                            verifyCode: verifySignInCode,
                                            requestPhoneCode:
                                                requestPhoneSignInCode,
                                            verifyPhoneCode:
                                                verifyPhoneSignInCode,
                                        }}
                                        loadOptions={loadSignInOptions}
                                    />
                                }
                            />
                        ) : (
                            <AccountCard
                                labelledBy="account-unavailable"
                                title="Couldn't load your account"
                                lead={
                                    <span role="status">
                                        Refresh the page to try again. You're
                                        still signed in.
                                    </span>
                                }
                            />
                        )}
                    </div>
                </main>
            </>
        );
    }

    return (
        <>
            <AccountHeader
                businessName={businessName}
                tabs={lookup.account.tabs}
                name={lookup.account.name}
            />
            {/* Before the page in the document at every width: fixed to the
                foot of a phone's screen, a row under the header beyond it,
                the side menu beside the page on a desk. */}
            <div className="lg:mx-auto lg:grid lg:max-w-[1200px] lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10 lg:px-6">
                <AccountTabBar
                    tabs={lookup.account.tabs}
                    unreadMessages={lookup.account.unreadMessages ?? 0}
                />
                <main
                    data-site-page=""
                    className={`${COLUMN} pb-[96px] pt-4 md:pb-16 md:pt-6 lg:mx-0 lg:max-w-none lg:px-0`}
                >
                    {children}
                </main>
            </div>
        </>
    );
}

/**
 * The account under a look: signed out, its sign-in page (the code asked
 * on the page, as the booking asks it); unreadable, said so; signed in,
 * the tabs, the page's title and the page, in the site's own chrome
 * (`SiteChromeFrame` keeps the header and footer under a look).
 */
async function LookAccount({
    look,
    siteId,
    businessName,
    lookup,
    children,
}: {
    look: LookId;
    siteId: string | null | undefined;
    businessName: string;
    lookup: Awaited<ReturnType<typeof getAccount>>;
    children: React.ReactNode;
}) {
    if (!lookup.ok) {
        if (lookup.reason === "signed-out") {
            const options = await signInOptionsFor(businessName);
            return (
                <AccountLookFrame
                    look={look}
                    businessName={businessName}
                    tabs={[]}
                    greeting=""
                    title="Sign in"
                >
                    <LookSignIn
                        look={look}
                        options={options}
                        api={SIGN_IN_API}
                        lead={signInLead(businessName)}
                    />
                </AccountLookFrame>
            );
        }
        return (
            <AccountLookFrame
                look={look}
                businessName={businessName}
                tabs={[]}
                greeting=""
                title="Your account"
            >
                <AccountCard
                    labelledBy="account-unavailable"
                    title="Couldn't load your account"
                    lead={
                        <span role="status">
                            Refresh the page to try again. You're still signed
                            in.
                        </span>
                    }
                />
            </AccountLookFrame>
        );
    }
    const greeting = await greetingFor(siteId);
    return (
        <AccountLookFrame
            look={look}
            businessName={businessName}
            tabs={lookup.account.tabs}
            name={lookup.account.name}
            unreadMessages={lookup.account.unreadMessages ?? 0}
            greeting={greeting}
            signOut={signOut}
        >
            {children}
        </AccountLookFrame>
    );
}

const SIGN_IN_API = {
    requestCode: requestSignInCode,
    verifyCode: verifySignInCode,
    requestPhoneCode: requestPhoneSignInCode,
    verifyPhoneCode: verifyPhoneSignInCode,
};

/** What signing in is for, in this business's words. */
function signInLead(businessName: string): string {
    return `Sign in to see your bookings, orders, messages and receipts with ${businessName}.`;
}

async function signInOptionsFor(businessName: string): Promise<SignInOptions> {
    return (
        (await getSignInOptions().catch(() => null)) ?? {
            businessName,
            phone: null,
            challenge: { required: false, siteKey: null },
        }
    );
}

/**
 * Home's greeting on the business's own clock (the booking page's zone,
 * read once per request with the site's layout); India without.
 */
async function greetingFor(siteId: string | null | undefined): Promise<string> {
    const booking = siteId
        ? await getBookingPage(siteId).catch(() => null)
        : null;
    return greetingWords(
        new Date(),
        booking?.ok ? booking.page.timezone : null,
    );
}

/**
 * The account in the layout the owner picked (KTD-8, plan U12), Classic or
 * a look: `menu` when they picked only a sign-in layout. Signed out, the
 * sign-in page in its layout (`plain`, today's form; `beside`, the form
 * beside the site's photograph); unreadable, said so; signed in, the
 * layout's tabs and the page. The site's header and footer stay around it
 * (`SiteChromeFrame`'s `accountLayout`).
 */
async function LayoutAccount({
    style,
    look,
    siteId,
    businessName,
    photo,
    lookup,
    children,
}: {
    style: SiteAccountStyle;
    look: LookId | undefined;
    siteId: string | null | undefined;
    businessName: string;
    photo: string | null;
    lookup: Awaited<ReturnType<typeof getAccount>>;
    children: React.ReactNode;
}) {
    const layout = style.layout ?? "menu";
    if (!lookup.ok) {
        if (lookup.reason === "signed-out") {
            const options = await signInOptionsFor(businessName);
            const beside = style.signIn === "beside";
            return (
                <AccountLayoutFrame
                    layout={layout}
                    look={look}
                    businessName={businessName}
                    tabs={[]}
                    greeting=""
                    // `beside` draws its own heading, the business by name.
                    title={beside ? false : "Sign in"}
                >
                    {beside ? (
                        <SignInBeside
                            look={look}
                            businessName={businessName}
                            photo={photo}
                            options={options}
                            api={SIGN_IN_API}
                            lead={signInLead(businessName)}
                        />
                    ) : (
                        <LookSignIn
                            look={look}
                            options={options}
                            api={SIGN_IN_API}
                            lead={signInLead(businessName)}
                        />
                    )}
                </AccountLayoutFrame>
            );
        }
        return (
            <AccountLayoutFrame
                layout={layout}
                look={look}
                businessName={businessName}
                tabs={[]}
                greeting=""
                title="Your account"
            >
                <AccountCard
                    labelledBy="account-unavailable"
                    title="Couldn't load your account"
                    lead={
                        <span role="status">
                            Refresh the page to try again. You're still signed
                            in.
                        </span>
                    }
                />
            </AccountLayoutFrame>
        );
    }
    return (
        <AccountLayoutFrame
            layout={layout}
            look={look}
            businessName={businessName}
            tabs={lookup.account.tabs}
            name={lookup.account.name}
            email={lookup.account.email}
            unreadMessages={lookup.account.unreadMessages ?? 0}
            greeting={await greetingFor(siteId)}
            signOut={signOut}
        >
            {children}
        </AccountLayoutFrame>
    );
}
