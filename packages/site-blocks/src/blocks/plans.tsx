"use client";

import { useCallback, useEffect, useState } from "react";

import type {
    LookId,
    RenderedPacks,
    RenderedPlans,
    SiteLookId,
} from "@saroh/block-contract";
import { resolveVariant, sectionFrameOf } from "@saroh/block-contract";

import { DEFAULT_API_URL } from "../api-url";
import type { AutopayMethod } from "../autopay/api";
import { gstUnderWords } from "../lib/gst-price";
import type { PublicPlan } from "../lib/plans-read";
import {
    isPublicPlan,
    plansAutopayMethods,
    plansNotTakingOrders,
    plansOf,
    plansOffered,
    plansPayOnline,
} from "../lib/plans-read";
import { cn } from "../lib/utils";
import type { LookProps } from "../look-context";
import { LookIcon } from "../look-icons";
import { ClubPlans } from "../looks/club/prices";
import { IronworksPlans } from "../looks/ironworks/prices";
import type { PricesActions } from "../prices/api";
import { PricesDone, useSignInFirst } from "../prices/flow";
import type { JoinablePlan } from "../prices/join-sheet";
import { JoinSheet } from "../prices/join-sheet";
import {
    planBrowsePrice,
    planEvery,
    planMoney,
    planPeriod,
    planPrice,
} from "../prices/plan-words";
import { askAboutHref } from "../shop/ask-about-ordering";
import { NotTakingOrders } from "../shop/not-taking-orders";
import { SiteLink } from "../site-link";
import { FeedFailed } from "./feed-failed";
import { layoutButton, LayoutFrame } from "./layout-kit";
import type { PacksFeed } from "./packs";
import PacksSection from "./packs";
import { PlansClub } from "./plans-club";
import { PlansCompare } from "./plans-compare";
import { priceButton, PriceFrame, weeksWords } from "./prices-look";

/**
 * `plans` v1 — the business's subscription plans on sale, read live (G9).
 *
 * The section stores a title, a line under it (template polish), a
 * highlight, a button label and one switch.
 * The plans come from `GET public/sites/:siteId/plans`, which serves only
 * plans on sale with their PUBLISHED values (never a draft or an unpublished
 * change) and 404s while Payments is off for the business. Two ways in:
 *
 * - **`feed`** — handed in by the page that serves the site (live or behind
 *   a preview token), read on the server. No plans (none on sale, Payments
 *   off, memberships not on the business's Saroh plan): the block renders
 *   NOTHING. A read that failed says so, and offers Try again (`FeedFailed`).
 * - **no feed, a `siteId`** — the editor's canvas. The block reads the same
 *   public list itself so the merchant sees their real plans, and says why
 *   the section is empty rather than vanishing.
 *
 * With neither (`siteId` undefined) it says where the plans come from.
 * `siteId` null is a live render that could not tell, and draws nothing.
 *
 * **The button never promises what the site can't do.** Where the live
 * site hands in its Join actions and the business can take the payment
 * online (`payOnline`), it is "Join": the join sheet (G20), signing in
 * first. Otherwise it opens the site's enquiry form with the plan named:
 * "Ask about joining". A site with neither shows no button. No copy here
 * names a way to pay (DEC-059) or promises automatic renewals: autopay is
 * offered only in the join sheet, from the provider's own list (D12).
 *
 * **GST is said before Join.** Where the read carries a plan's `gst`, the
 * amount beside Join is the amount to pay each period, with the GST in or
 * on it under it: "₹2,360 / month" over "₹2,000 + ₹360 GST (18%)", or
 * "₹2,000 / month" over "Includes ₹305.08 GST (18%)". A card that is only
 * browsed (no Join) keeps the typed price, with "+ GST" after it when GST
 * comes on top. The API's numbers, only written out.
 *
 * Drawn from `--site-*` only; gates G2 and G7 fail the build otherwise.
 */

// The read's checks live beside the server's use of them (lib/plans-read).
export {
    isPublicPlan,
    plansAutopayMethods,
    plansNotTakingOrders,
    plansOf,
    plansPayOnline,
};
export type { PublicPlan };

/** The plans to show and where their button goes. */
export interface PlansFeed {
    plans: PublicPlan[];
    /**
     * The page holding the site's enquiry form, e.g. `/contact#enquiry`, or
     * null when the site has none (no button is drawn).
     */
    joinHref: string | null;
    /**
     * Whether a signed-in customer can join online now (G20): the business
     * can take the payment. Absent or false: "Ask about joining".
     */
    payOnline?: boolean;
    /**
     * Every way the business's provider can take autopay (D12), for the
     * join sheet's "Pay with". Absent or empty: autopay isn't offered.
     */
    autopayMethods?: AutopayMethod[];
    /**
     * The business isn't taking orders on this site just now (#800): the
     * plans show, with no button, and the section says so.
     */
    notTakingOrders?: boolean;
    /**
     * How long a member may pause, in weeks (DEC-172 U7), from the read:
     * said beside the plans under a look. Absent or empty: pausing isn't
     * offered, and nothing is said about it.
     */
    pauseWeeks?: number[];
    /** The read failed: not "none", so the section says so (`FeedFailed`). */
    failed?: boolean;
}

/** What the section is called when the merchant left the title empty. */
export const PLANS_TITLE = "Plans";

/** The button's words when the merchant left them empty. */
export const PLANS_BUTTON = "Ask about joining";

/** The button's words where the customer can join online (G20). */
export const PLANS_JOIN = "Join";

/** The badge on a highlighted plan that more members chose than any other. */
export const MOST_CHOSEN = "Most chosen";

// Said the same way on the cards and in the join sheet (G20).
export { planEvery, planPrice };

/** Where a plan's button goes: the enquiry form, with the plan named. */
export function joinHref(enquiryHref: string, planName: string): string {
    return askAboutHref(enquiryHref, planName, "join");
}

/** A value with something in it, else null: an empty string says nothing. */
function said(value: string | null | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed === undefined || trimmed === "" ? null : trimmed;
}

type LoadState =
    | { kind: "loading" }
    | { kind: "ready"; plans: PublicPlan[]; payOnline: boolean }
    /** 404: Payments is off, or the site isn't one the API serves. */
    | { kind: "off" }
    /** The business's Saroh plan leaves memberships off: none listed. */
    | { kind: "unoffered" }
    | { kind: "error" };

/** What a Plans block offers (DEC-228); anything else draws as plans. */
export function plansShow(content: RenderedPlans): "plans" | "packs" | "both" {
    return content.show === "packs" || content.show === "both"
        ? content.show
        : "plans";
}

type PlansProps = LookProps & {
    /** A gym look that lays the plans out itself (Ironworks, DEC-317). */
    dress?: SiteLookId;
    content: RenderedPlans;
    beside?: React.ReactNode;
    feed?: PlansFeed;
    /**
     * The class packs on sale, read by the page that serves the site, for
     * Show = packs or both (DEC-228). Undefined beside a plans `feed`: the
     * page read none, so no packs are drawn rather than the canvas's notes.
     */
    packs?: PacksFeed;
    prices?: PricesActions | null;
    siteId?: string | null;
    apiUrl?: string;
};

/**
 * The Plans block (G9), which also sells class packs (DEC-228, "Show"):
 * plans, packs, or plans then packs, the packs drawn as the Class packs
 * block draws them. With Both and no plans on sale, the packs lead under
 * the block's own title, and only one "nothing on sale" note is said.
 */
export default function PlansSection(props: PlansProps) {
    const { content, feed, packs, siteId } = props;
    const show = plansShow(content);
    if (show === "plans") return <PlansOnly {...props} />;
    const noPlans = show === "packs" || feed?.plans.length === 0;
    const packsContent: RenderedPacks = {
        title: noPlans ? content.title : undefined,
        // The plans' button words are for joining; packs keep their own
        // unless the block sells packs alone.
        buttonLabel: show === "packs" ? content.buttonLabel : undefined,
        showDescriptions: content.showDescriptions,
    };
    const packsBlock = (
        <PacksSection
            content={packsContent}
            feed={packs}
            prices={props.prices}
            apiUrl={props.apiUrl}
            look={props.look}
            dress={props.dress}
            plansOnPage={!noPlans}
            // A live page that read plans but no packs draws none.
            siteId={feed !== undefined && packs === undefined ? null : siteId}
        />
    );
    if (show === "packs") return packsBlock;
    // Club (DEC-317): its plans, then its packs strip in the same band.
    if (props.dress === "club" && !noPlans) {
        return (
            <>
                <PlansOnly {...props} quietWhenNone packsFollow />
                {packsBlock}
            </>
        );
    }
    if (props.dress === "ironworks" && !noPlans) {
        return (
            <>
                <PlansOnly {...props} quietWhenNone packsFollow />
                {packsBlock}
            </>
        );
    }
    // Classic draws the packs as rows under the plans' columns, in the
    // plans' own section (DEC-295, board FTS-Plans A). A look keeps its
    // own columns.
    if (!props.look && !noPlans) {
        const rows = (
            <PacksSection
                content={packsContent}
                feed={packs}
                prices={props.prices}
                apiUrl={props.apiUrl}
                plansOnPage
                rows
                siteId={
                    feed !== undefined && packs === undefined ? null : siteId
                }
            />
        );
        return (
            <PlansOnly
                {...props}
                quietWhenNone
                after={rows}
                alone={packsBlock}
            />
        );
    }
    return (
        <>
            <PlansOnly {...props} quietWhenNone />
            {packsBlock}
        </>
    );
}

function PlansOnly({
    content,
    feed,
    prices = null,
    siteId,
    apiUrl = DEFAULT_API_URL,
    look,
    dress,
    packsFollow = false,
    beside = null,
    quietWhenNone = false,
    after = null,
    alone = null,
}: LookProps & {
    dress?: SiteLookId;
    /** Ironworks: the packs strip follows in the same band. */
    packsFollow?: boolean;
    /** Classic's pack row, under the plans' columns (DEC-295). */
    after?: React.ReactNode;
    /**
     * The packs on their own, drawn in place of a quiet nothing or under a
     * canvas note, so the packs never vanish with the plans.
     */
    alone?: React.ReactNode;
    /**
     * Packs follow (Show = both): with no plans on sale the canvas says
     * nothing here, so the packs' own note is the only one.
     */
    quietWhenNone?: boolean;
    content: RenderedPlans;
    /**
     * Under a look, cards drawn first in the plans' own row: Live's class
     * packs (VB01, `PageSections`). Absent: the plans alone.
     */
    beside?: React.ReactNode;
    /** The plans, read by the page that serves the site (live or preview). */
    feed?: PlansFeed;
    /**
     * Join's actions, handed in by the live site when the account area is
     * on (G20). Null: the button asks about joining instead.
     */
    prices?: PricesActions | null;
    /**
     * The site, when the block reads its plans itself (the editor's canvas).
     * Null: a live render that could not tell, so nothing is drawn.
     * Undefined: no site at all; the block says what will show.
     */
    siteId?: string | null;
    /** Base URL of the public API. See {@link DEFAULT_API_URL}. */
    apiUrl?: string;
}) {
    const reads = feed === undefined && typeof siteId === "string";
    const [state, setState] = useState<LoadState>({ kind: "loading" });

    const load = useCallback(async (): Promise<LoadState> => {
        if (typeof siteId !== "string") return { kind: "error" };
        try {
            const res = await fetch(
                `${apiUrl}/public/sites/${encodeURIComponent(siteId)}/plans`,
                { headers: { accept: "application/json" } },
            );
            if (res.status === 404) return { kind: "off" };
            if (!res.ok) return { kind: "error" };
            const body: unknown = await res.json().catch(() => null);
            const plans = plansOf(body);
            if (plans && !plansOffered(body)) return { kind: "unoffered" };
            return plans
                ? { kind: "ready", plans, payOnline: plansPayOnline(body) }
                : { kind: "error" };
        } catch {
            return { kind: "error" };
        }
    }, [apiUrl, siteId]);

    useEffect(() => {
        if (!reads) return;
        let active = true;
        void load().then((next) => {
            if (active) setState(next);
        });
        return () => {
            active = false;
        };
    }, [reads, load]);

    const title = said(content.title) ?? PLANS_TITLE;

    if (feed?.failed) {
        return <FeedFailed title={title} things="our plans" look={look} />;
    }
    if (feed) {
        return (
            <PlanCards
                content={content}
                title={title}
                feed={feed}
                prices={prices}
                apiUrl={apiUrl}
                look={look}
                dress={dress}
                packsFollow={packsFollow}
                beside={beside}
                after={after}
            />
        );
    }
    if (siteId === null) return null;
    if (siteId === undefined) {
        return (
            <PlansNote title={title}>
                Your plans on sale show here on your live site, with their price
                and how often.
            </PlansNote>
        );
    }
    if (state.kind === "loading") {
        return (
            <PlansNote title={title} busy>
                Loading your plans…
            </PlansNote>
        );
    }
    if (state.kind === "error") {
        return (
            <PlansNote
                title={title}
                action={
                    <button
                        type="button"
                        onClick={() => {
                            setState({ kind: "loading" });
                            void load().then(setState);
                        }}
                        className={textButton}
                    >
                        Try again
                    </button>
                }
            >
                We couldn&apos;t load your plans right now.
            </PlansNote>
        );
    }
    if (
        quietWhenNone &&
        (state.kind === "off" ||
            state.kind === "unoffered" ||
            state.plans.length === 0)
    ) {
        return alone;
    }
    if (state.kind === "off") {
        return (
            <PlansNote title={title}>
                Payments is off, so this section is left off your live site.
                Turn Payments on and publish a plan, and your plans show here.
            </PlansNote>
        );
    }
    if (state.kind === "unoffered") {
        return (
            <PlansNote title={title}>
                Memberships aren&apos;t on your Saroh plan, so this section is
                left off your live site. Members you already have keep renewing.
                Upgrade and your plans show here again.
            </PlansNote>
        );
    }
    if (state.plans.length === 0) {
        return (
            <PlansNote title={title}>
                No plans on sale yet. Publish a plan and it shows here. Until
                then this section is left off your live site.
            </PlansNote>
        );
    }
    return (
        <PlanCards
            content={content}
            title={title}
            // The canvas has no enquiry page to hand: the button is drawn,
            // not followed.
            feed={{
                plans: state.plans,
                joinHref: null,
                payOnline: state.payOnline,
            }}
            canvas
            look={look}
            dress={dress}
            packsFollow={packsFollow}
            after={after}
        />
    );
}

const focusRing =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-accent focus-visible:ring-offset-2 focus-visible:ring-offset-site-bg";

const textButton = cn(
    "coarse:inline-flex coarse:min-h-11 coarse:items-center cursor-pointer rounded-[var(--site-radius)] text-sm font-semibold text-site-accent-text underline-offset-4 transition-opacity hover:underline active:opacity-70",
    focusRing,
);

/*
 * The design's card button: the merchant's accent, the site's radius.
 * 38px under a mouse, 44px under a finger.
 */
const joinButton =
    "coarse:h-11 inline-flex h-[38px] shrink-0 items-center whitespace-nowrap rounded-[var(--site-radius)] bg-site-accent px-3.5 text-[13.5px] font-bold text-site-accent-fg";

/** Said where there is nothing to list: the canvas, never the live site. */
function PlansNote({
    title,
    busy = false,
    action,
    children,
}: {
    title: string;
    busy?: boolean;
    action?: React.ReactNode;
    children: React.ReactNode;
}) {
    return (
        <LayoutFrame title={title}>
            <div
                role={action ? "alert" : "status"}
                aria-busy={busy || undefined}
                className="border-site-border text-site-body grid justify-items-start gap-2 rounded-[calc(var(--site-radius)*1.4)] border border-dashed p-5 text-sm leading-relaxed"
            >
                <p>{children}</p>
                {action ?? null}
            </div>
        </LayoutFrame>
    );
}

function PlanCards({
    content,
    title,
    feed,
    prices = null,
    canvas = false,
    apiUrl,
    look,
    dress,
    packsFollow = false,
    beside = null,
    after = null,
}: {
    dress?: SiteLookId;
    packsFollow?: boolean;
    content: RenderedPlans;
    title: string;
    feed: PlansFeed;
    /** Drawn under Classic's columns: the class pack row (Show = both). */
    after?: React.ReactNode;
    prices?: PricesActions | null;
    /** Where a checkout's return is posted (P1). */
    apiUrl?: string;
    /** Drawn in the editor: the button shows its words but goes nowhere. */
    canvas?: boolean;
    /** The site's look (DEC-172, U7); absent is Classic. */
    look?: LookId;
    /** Cards drawn first in the row (`PlansSection`'s `beside`). */
    beside?: React.ReactNode;
}) {
    // Not taking orders (#800): nothing to click that cannot work, not even
    // "Ask about joining".
    const stopped = !canvas && feed.notTakingOrders === true;
    const joins = !stopped && prices !== null && feed.payOnline === true;
    const flow = useSignInFirst(joins ? prices : null);
    const [joining, setJoining] = useState<JoinablePlan | null>(null);
    const [done, setDone] = useState<string | null>(null);
    if (feed.plans.length === 0) return null;
    const highlightFirst = content.highlight !== "none";
    const showDescriptions = content.showDescriptions !== false;
    const showPrices = content.showPrices !== false;
    // The canvas says what the live site's button will say.
    const joinWords = joins || (canvas && feed.payOnline === true);
    // Beside Join the price is the amount to pay, with its GST under it.
    const paying = joinWords;
    const label =
        said(content.buttonLabel) ?? (joinWords ? PLANS_JOIN : PLANS_BUTTON);

    function join(plan: PublicPlan) {
        setDone(null);
        flow.signedIn(
            () => setJoining(plan),
            `the customer signs in here and pays ${planPrice(plan)} to join ${plan.name}`,
        );
    }

    // Join's sheets, the same under every look.
    const sheets = joins ? (
        <>
            {flow.sheet}
            {flow.customer ? (
                <JoinSheet
                    plan={joining}
                    onClose={() => setJoining(null)}
                    businessName={prices.businessName}
                    customer={flow.customer}
                    api={prices.join}
                    apiUrl={apiUrl}
                    autopayMethods={feed.autopayMethods ?? []}
                    onJoined={(message) => {
                        setJoining(null);
                        setDone(message);
                    }}
                    onSignedOut={() => {
                        const plan = joining;
                        setJoining(null);
                        flow.signInAgain(() => setJoining(plan));
                    }}
                />
            ) : null}
        </>
    ) : null;

    // Club (DEC-317): the board's three ruled columns, the most chosen on
    // the green; the same Join, sheets and notes.
    if (dress === "club") {
        return (
            <ClubPlans
                eyebrow={sectionFrameOf(content).eyebrow}
                title={title}
                intro={said(content.intro)}
                plans={feed.plans}
                packsFollow={packsFollow}
                price={(plan) => {
                    if (!showPrices) return null;
                    const { money, plusGst } = planMoney(plan, paying);
                    const per = planEvery(plan) ? planPeriod(plan) : null;
                    return {
                        money,
                        per: per ? `${per}${plusGst ? " + GST" : ""}` : null,
                        gst: paying
                            ? gstUnderWords(plan.gst, plan.currency)
                            : null,
                    };
                }}
                ticks={(plan) => includedIn(content, plan.id)}
                action={(plan, highlighted) => {
                    const classes = highlighted ? "cl-btn2" : "cl-btn";
                    const words = said(content.buttonLabel) ?? "Join";
                    const label = `${words}: ${plan.name}`;
                    const primary = highlighted
                        ? { "data-site-primary": "" }
                        : {};
                    if (canvas) return <span className={classes}>{words}</span>;
                    if (joins) {
                        return (
                            <button
                                type="button"
                                onClick={() => join(plan)}
                                aria-label={label}
                                className={classes}
                                {...primary}
                            >
                                {words}
                            </button>
                        );
                    }
                    return feed.joinHref && !stopped ? (
                        <SiteLink
                            href={joinHref(feed.joinHref, plan.name)}
                            aria-label={label}
                            className={classes}
                            {...primary}
                        >
                            {words}
                        </SiteLink>
                    ) : null;
                }}
                notes={
                    <>
                        {done && prices ? (
                            <PricesDone
                                message={done}
                                accountHref={prices.accountHref}
                            />
                        ) : null}
                        {stopped ? <NotTakingOrders /> : null}
                        {sheets}
                    </>
                }
            />
        );
    }

    // Ironworks (DEC-317): the board's three columns, the most chosen
    // inked; the same Join, sheets and notes.
    if (dress === "ironworks") {
        return (
            <IronworksPlans
                title={title}
                intro={said(content.intro)}
                plans={feed.plans}
                packsFollow={packsFollow}
                price={(plan) => {
                    if (!showPrices) return null;
                    const { money, plusGst } = planMoney(plan, paying);
                    const per = planEvery(plan) ? planPeriod(plan) : null;
                    return {
                        money,
                        per: per ? `${per}${plusGst ? " + GST" : ""}` : null,
                        gst: paying
                            ? gstUnderWords(plan.gst, plan.currency)
                            : null,
                    };
                }}
                ticks={(plan) => includedIn(content, plan.id)}
                action={(plan, highlighted) => {
                    const classes = `iw-btn ${highlighted ? "iw-bv" : "iw-bo"} iw-wide`;
                    const words =
                        said(content.buttonLabel) ??
                        `Join ${plan.name.toLowerCase()}`;
                    const primary = highlighted
                        ? { "data-site-primary": "" }
                        : {};
                    if (canvas) return <span className={classes}>{words}</span>;
                    if (joins) {
                        return (
                            <button
                                type="button"
                                onClick={() => join(plan)}
                                className={classes}
                                {...primary}
                            >
                                {words}
                            </button>
                        );
                    }
                    return feed.joinHref && !stopped ? (
                        <SiteLink
                            href={joinHref(feed.joinHref, plan.name)}
                            className={classes}
                            {...primary}
                        >
                            {words}
                        </SiteLink>
                    ) : null;
                }}
                notes={
                    <>
                        {done && prices ? (
                            <PricesDone
                                message={done}
                                accountHref={prices.accountHref}
                            />
                        ) : null}
                        {stopped ? <NotTakingOrders /> : null}
                        {sheets}
                    </>
                }
            />
        );
    }

    // Club (5 Dec layouts): one plan featured beside the photo, the rest
    // as lines under it, each with its own button.
    if (resolveVariant("plans", content) === "club") {
        const textLink = cn(
            "text-site-accent-text inline-flex min-h-11 items-center whitespace-nowrap text-[15px] font-semibold underline underline-offset-4",
            !canvas && "cursor-pointer hover:no-underline",
            !canvas && focusRing,
        );
        const featuredClass = look
            ? priceButton(look, true)
            : cn(
                  joinButton,
                  "coarse:h-12 h-12 w-full justify-center px-5 text-[15px]",
                  !canvas &&
                      "cursor-pointer transition-[opacity,transform] hover:opacity-90 active:scale-[0.98]",
                  !canvas && focusRing,
              );
        return (
            <PlansClub
                content={content}
                title={title}
                intro={said(content.intro)}
                plans={feed.plans}
                highlight={highlightFirst}
                showDescriptions={showDescriptions}
                eyebrow={planEvery}
                badge={
                    highlightFirst && feed.plans.some((p) => p.mostChosen)
                        ? MOST_CHOSEN
                        : null
                }
                price={(plan) => {
                    if (!showPrices) return null;
                    const gst = paying
                        ? gstUnderWords(plan.gst, plan.currency)
                        : null;
                    return (
                        <>
                            {paying ? planPrice(plan) : planBrowsePrice(plan)}
                            {gst ? (
                                <span
                                    data-price-gst=""
                                    className="text-site-muted font-site-body block text-xs font-normal"
                                >
                                    {gst}
                                </span>
                            ) : null}
                        </>
                    );
                }}
                action={(plan, featured) => {
                    const classes = featured ? featuredClass : textLink;
                    if (canvas) return <span className={classes}>{label}</span>;
                    if (joins) {
                        return (
                            <button
                                type="button"
                                onClick={() => join(plan)}
                                aria-label={`${label}: ${plan.name}`}
                                className={classes}
                            >
                                {label}
                            </button>
                        );
                    }
                    return feed.joinHref && !stopped ? (
                        <SiteLink
                            href={joinHref(feed.joinHref, plan.name)}
                            aria-label={`${label}: ${plan.name}`}
                            className={classes}
                        >
                            {label}
                        </SiteLink>
                    ) : null;
                }}
            >
                {done && prices ? (
                    <PricesDone
                        message={done}
                        accountHref={prices.accountHref}
                    />
                ) : null}
                {stopped ? <NotTakingOrders /> : null}
                {sheets}
            </PlansClub>
        );
    }

    // Compare (DEC-228): a table of what each plan includes, its buttons
    // under it, in the look's buttons under a look.
    if (resolveVariant("plans", content) === "compare") {
        const buttonClass = (highlighted: boolean) =>
            look
                ? priceButton(look, highlighted)
                : cn(
                      joinButton,
                      "w-full justify-center",
                      !canvas &&
                          "cursor-pointer transition-[opacity,transform] hover:opacity-90 active:scale-[0.98]",
                      !canvas && focusRing,
                  );
        const table = (
            <PlansCompare
                content={content}
                plans={feed.plans}
                highlightFirst={highlightFirst}
                eyebrow={planEvery}
                badge={(plan, highlighted) =>
                    highlighted && plan.mostChosen ? MOST_CHOSEN : null
                }
                price={(plan) => {
                    if (!showPrices) return null;
                    const gst = paying
                        ? gstUnderWords(plan.gst, plan.currency)
                        : null;
                    return (
                        <>
                            {paying ? planPrice(plan) : planBrowsePrice(plan)}
                            {gst ? (
                                <span
                                    data-price-gst=""
                                    className="text-site-muted block text-xs font-normal"
                                >
                                    {gst}
                                </span>
                            ) : null}
                        </>
                    );
                }}
                action={(plan, highlighted) => {
                    const classes = buttonClass(highlighted);
                    if (canvas) return <span className={classes}>{label}</span>;
                    if (joins) {
                        return (
                            <button
                                type="button"
                                onClick={() => join(plan)}
                                aria-label={`${label}: ${plan.name}`}
                                className={classes}
                            >
                                {label}
                            </button>
                        );
                    }
                    return feed.joinHref && !stopped ? (
                        <SiteLink
                            href={joinHref(feed.joinHref, plan.name)}
                            aria-label={`${label}: ${plan.name}`}
                            className={classes}
                        >
                            {label}
                        </SiteLink>
                    ) : null;
                }}
            />
        );
        const notes = (
            <>
                {done && prices ? (
                    <PricesDone
                        message={done}
                        accountHref={prices.accountHref}
                    />
                ) : null}
                {stopped ? <NotTakingOrders /> : null}
            </>
        );
        return look ? (
            <PriceFrame
                content={content}
                look={look}
                title={title}
                intro={said(content.intro)}
            >
                {notes}
                {table}
                {sheets}
            </PriceFrame>
        ) : (
            <LayoutFrame title={title} intro={said(content.intro)}>
                {notes}
                {table}
                {sheets}
            </LayoutFrame>
        );
    }

    // Classic and every look (DEC-295, board FTS-Plans A): a column a
    // plan, its name, its line, the price set large with its period, what
    // it includes, how long a member may pause, and one button across its
    // foot; the highlighted plan filled in the accent. A look keeps only
    // its tokens (heading, buttons, corners). Classic's class pack row
    // follows when the block shows both; Live's packs sit `beside`.
    const pause = weeksWords(feed.pauseWeeks ?? []);
    return (
        <LayoutFrame title={title} intro={said(content.intro)} look={look}>
            {done && prices ? (
                <PricesDone message={done} accountHref={prices.accountHref} />
            ) : null}
            {stopped ? <NotTakingOrders /> : null}
            <ul
                className={cn(
                    "grid gap-5 md:gap-7",
                    // "Show as" (G16): one plan per row, or side by side,
                    // filling the row: two plans take half each.
                    content.layout === "list"
                        ? "grid-cols-1"
                        : "[grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr))]",
                )}
            >
                {beside}
                {feed.plans.map((plan, index) => {
                    const highlighted = highlightFirst && index === 0;
                    const description = showDescriptions
                        ? said(plan.description)
                        : null;
                    const gstLine =
                        showPrices && paying
                            ? gstUnderWords(plan.gst, plan.currency)
                            : null;
                    const { money, plusGst } = planMoney(plan, paying);
                    const per = planEvery(plan) ? planPeriod(plan) : null;
                    // "Join for ₹650 a month", where the plan can be joined
                    // and the merchant chose no words of their own.
                    const words =
                        said(content.buttonLabel) ??
                        (joinWords
                            ? showPrices
                                ? `Join for ${money}${per ? ` a ${per}` : ""}`
                                : PLANS_JOIN
                            : PLANS_BUTTON);
                    const ticks = includedIn(content, plan.id);
                    // The page's main action (sticky actions): the
                    // highlighted plan's button.
                    const primary = highlighted
                        ? { "data-site-primary": "" }
                        : {};
                    const button = cn(
                        layoutButton(
                            look,
                            "outline",
                            "w-full justify-center text-center",
                        ),
                        // On the accent, the one filled in the page's own
                        // ground (the board's Plus column).
                        highlighted &&
                            "bg-site-bg text-site-fg border-site-bg hover:bg-site-bg",
                        !canvas &&
                            "cursor-pointer transition-[opacity,transform] hover:opacity-90 active:scale-[0.98]",
                        !canvas && focusRing,
                    );
                    return (
                        <li
                            key={plan.id}
                            data-plan-column=""
                            className={cn(
                                // A card's corner, never the button's (a
                                // pill under Quiet).
                                "rounded-site-s flex min-w-0 flex-col gap-3.5 border p-7 sm:p-10",
                                highlighted
                                    ? "bg-site-accent text-site-accent-fg border-site-accent"
                                    : "bg-site-surface text-site-fg border-site-border",
                            )}
                        >
                            <span className="flex items-center justify-between gap-3">
                                <h3 className="font-site-heading text-[calc(1.875rem*var(--site-heading-scale))] font-semibold leading-tight [overflow-wrap:anywhere]">
                                    {plan.name}
                                </h3>
                                {highlighted && plan.mostChosen ? (
                                    <span className="bg-site-bg text-site-fg shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[14px] font-semibold">
                                        {MOST_CHOSEN}
                                    </span>
                                ) : null}
                            </span>
                            {description ? (
                                <p className="whitespace-pre-line leading-relaxed opacity-[0.85]">
                                    {description}
                                </p>
                            ) : null}
                            {showPrices ? (
                                <p className="flex flex-wrap items-baseline gap-x-2">
                                    <span className="font-site-heading text-[calc(3.25rem*var(--site-heading-scale))] font-normal tabular-nums leading-none tracking-[-0.02em]">
                                        {money}
                                    </span>{" "}
                                    <span>
                                        {[
                                            per ? `a ${per}` : null,
                                            plusGst ? "+ GST" : null,
                                        ]
                                            .filter(Boolean)
                                            .join(" ")}
                                    </span>
                                </p>
                            ) : null}
                            {gstLine ? (
                                <p
                                    data-price-gst=""
                                    className="-mt-1.5 text-[14px] tabular-nums opacity-80"
                                >
                                    {gstLine}
                                </p>
                            ) : null}
                            {ticks.length > 0 ? (
                                <ul className="mb-2">
                                    {ticks.map((tick) => (
                                        <li
                                            key={tick}
                                            className="flex gap-2.5 py-1"
                                        >
                                            <LookIcon name="check" size={20} />
                                            <span>{tick}</span>
                                        </li>
                                    ))}
                                </ul>
                            ) : null}
                            {pause ? (
                                <p className="text-[15px] opacity-80">
                                    Pause for {pause}
                                </p>
                            ) : null}
                            <div className="mt-auto pt-1">
                                {canvas ? (
                                    <span className={button}>{words}</span>
                                ) : joins ? (
                                    <button
                                        type="button"
                                        onClick={() => join(plan)}
                                        aria-label={`${words}: ${plan.name}`}
                                        className={button}
                                        {...primary}
                                    >
                                        {words}
                                    </button>
                                ) : feed.joinHref && !stopped ? (
                                    <SiteLink
                                        href={joinHref(
                                            feed.joinHref,
                                            plan.name,
                                        )}
                                        aria-label={`${words}: ${plan.name}`}
                                        className={button}
                                        {...primary}
                                    >
                                        {words}
                                    </SiteLink>
                                ) : null}
                            </div>
                        </li>
                    );
                })}
            </ul>
            {after}
            {sheets}
        </LayoutFrame>
    );
}

/**
 * What a plan includes, from the block's typed rows (`includes`, DEC-228):
 * each row the plan has a cell in, its label with the cell's words after
 * it ("Teas posted each month: 2").
 */
function includedIn(content: RenderedPlans, planId: string): string[] {
    return (content.includes ?? []).flatMap((row) => {
        const cell = row.cells?.find((c) => c.id === planId);
        if (!cell) return [];
        const words = said(cell.words);
        return [words ? `${row.label}: ${words}` : row.label];
    });
}
