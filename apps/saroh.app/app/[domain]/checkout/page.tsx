import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import type { SignInOptions } from "@saroh/site-blocks";
import { LookCheckout, lookOf, reachOf } from "@saroh/site-blocks";

import {
    requestPhoneSignInCode,
    requestSignInCode,
    saveSignInName,
    verifyPhoneSignInCode,
    verifySignInCode,
} from "@/app/[domain]/account/actions";
import {
    checkoutStanding,
    quoteBag,
    savedDeliveryAddress,
    startCheckout,
} from "@/app/[domain]/shop/actions";

import { VisitStep } from "@/components/visit-step";
import { publicApiUrl } from "@/lib/api-url";
import { getSignedInCustomer } from "@/lib/customer-session";
import { dontCachePage } from "@/lib/page-cache/site-rules";
import { getSiteForPage } from "@/lib/publication";
import { getCheckoutOptions } from "@/lib/shop-checkout";
import { getSignInOptions } from "@/lib/sign-in";
import { getSiteContact } from "@/lib/site-contact";
import { getFooterFacts, soldByFor } from "@/lib/site-footer";

/**
 * `/checkout` for every look (DEC-172, DEC-289, plan U9, #1102): where the
 * bag leads. Pick-up or delivery is asked once, here; then the customer's
 * details, with the email's code inside the page; then how they'll pay.
 * The bag itself is the visit's (`bag-store.ts`), read in the browser.
 *
 * A site with no look is Classic and draws in Classic's frame (U16, the
 * Classic switch). A site that isn't taking online orders now is sent to
 * its shop. A private path: never indexed, never kept by the page cache
 * (`lib/private-paths.ts`).
 */

export const metadata: Metadata = {
    title: "Check out",
    robots: { index: false, follow: false },
};

export default async function LookCheckoutPage({
    params,
}: {
    params: Promise<{ domain: string }>;
}) {
    const { domain } = await params;
    const resolved = await getSiteForPage(domain);
    if (!resolved?.siteId) notFound();
    const look = lookOf(resolved.snapshot.site.look);
    const checkout = await getCheckoutOptions(resolved.siteId);
    if (!checkout?.canOrder) redirect("/shop");
    // Per visitor: who is signed in, and what they chose.
    dontCachePage("checkout");

    const businessName = resolved.snapshot.site.name;
    const [customer, options, facts, contact] = await Promise.all([
        getSignedInCustomer().catch(() => null),
        getSignInOptions().catch((): SignInOptions | null => null),
        getFooterFacts(resolved.siteId),
        // The phone and WhatsApp offered when paying fails.
        getSiteContact(resolved.siteId).catch(() => null),
    ]);

    return (
        <main className="w-full">
            {/* The visit started a checkout (U15): once a visit. */}
            <VisitStep step="started" />
            <LookCheckout
                look={look}
                site={resolved.siteId}
                businessName={businessName}
                soldBy={soldByFor(facts, businessName, true)}
                api={{
                    quote: quoteBag,
                    start: startCheckout,
                    standing: checkoutStanding,
                    savedAddress: savedDeliveryAddress,
                }}
                apiUrl={publicApiUrl()}
                reach={reachOf(contact)}
                account={{
                    customer,
                    options: options ?? {
                        businessName,
                        phone: null,
                        challenge: { required: false, siteKey: null },
                    },
                    signIn: {
                        requestCode: requestSignInCode,
                        verifyCode: verifySignInCode,
                        requestPhoneCode: requestPhoneSignInCode,
                        verifyPhoneCode: verifyPhoneSignInCode,
                        updateName: saveSignInName,
                    },
                }}
            />
        </main>
    );
}
