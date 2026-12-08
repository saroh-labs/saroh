"use client";

import type { LookId } from "@saroh/block-contract";

import type { BusinessReach } from "../reach-links";
import { SitePageState } from "../shop/page-state";
import { SiteBusinessProvider, useSiteBusiness } from "../site-business";
import type { BookingFlowProps } from "./booking-account";
import { LookBookingFlow } from "./look-flow";

export { accountPhone } from "./booking-account";
export type { BookingAccount, BookingFlowProps } from "./booking-account";

/**
 * The customer's booking page on a merchant's site (U19), `/<domain>/book`:
 * what → who (when more than one person takes it) → when → who they are →
 * how they pay → booked, with a summary beside it (a bar pinned to the
 * bottom on a phone).
 *
 * **The step is in the address** (site templates v2 U9, KD7):
 * `?service=…&staff=…&date=…&start=…&step=what|who|when|details|pay|done`,
 * moved with the History API, so Back and Forward walk the steps with no
 * server render, a reload stays where it was, and a link opens on its step
 * — or the earliest one whose choices are missing. Nothing private goes in
 * it (`step-url.ts`). One question a screen, in board C's frame, for every
 * site (`look-flow.tsx`); a site with no look draws it in Classic's shapes.
 *
 * Sign-in is always on (A9, ADR-011): Your details signs in with a code,
 * and the booking is made from there. Pay now holds the place
 * (15 minutes, 30 at Stripe) while the booker pays through the business's own provider;
 * Back from paying keeps the hold (U9). A class credit is offered first
 * (A10); a full class offers its waitlist (A12).
 *
 * The state lives in hooks beside this file (`use-times`, `use-kept-choice`,
 * `use-hold-watch`, `use-booking-actions`, `use-step-history`); the words
 * about paying are `flow-words.ts`, and the drawing is `look-*.tsx`.
 *
 * Drawn from `--site-*` only (gate G2): the merchant's palette, never
 * Saroh's. Nothing here promises an email or a text — Saroh sends neither.
 */

export default function BookingFlow(props: BookingFlowProps) {
    // Every site books in board C's frame (DEC-172, U11, the Classic switch
    // C3); without a look it is drawn in Classic's shapes (`bookStyles`).
    return (
        <WithPayInPerson page={props.page}>
            <LookBookingFlow {...props} />
        </WithPayInPerson>
    );
}

/**
 * The page's own rules say where people pay in person (KTD-11): every card
 * under here reads it from the business (`usePayInPerson`).
 */
function WithPayInPerson({
    page,
    children,
}: {
    page: BookingFlowProps["page"];
    children: React.ReactNode;
}) {
    const business = useSiteBusiness();
    const place = page.rules.payInPersonPlace ?? business.payInPersonPlace;
    return (
        <SiteBusinessProvider value={{ ...business, payInPersonPlace: place }}>
            {children}
        </SiteBusinessProvider>
    );
}

/**
 * The booking page when its business could not be read: said plainly, in the
 * site's palette, with a way to ask again (the address as it was opened)
 * and the ways to reach the business. Nothing to click that cannot work.
 */
export function BookingUnavailable({
    business,
    retryHref = null,
    reach = null,
    look,
}: {
    business: string;
    /** The page's own address: "Try again" asks for it afresh. */
    retryHref?: string | null;
    /** A call and a message, when the site shows them. */
    reach?: BusinessReach | null;
    /** Folio, Quiet or Live (DEC-172, U15); absent is Classic. */
    look?: LookId;
}) {
    return (
        <SitePageState
            title="We couldn't open the booking page"
            failed
            retryHref={retryHref}
            reach={reach}
            look={look}
        >
            Something went wrong on our side. Try again in a moment, or get in
            touch with {business} to book.
        </SitePageState>
    );
}
