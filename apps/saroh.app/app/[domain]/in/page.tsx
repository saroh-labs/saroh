import type { Metadata } from "next";

import {
    CheckInMessage,
    CheckInScan,
    CheckInSignInFrame,
    LookSignIn,
    lookOf,
} from "@saroh/site-blocks";

import { getAccountSite } from "@/lib/account-site";
import type { CheckInPageProps } from "@/lib/check-in";
import {
    CHECK_IN_METADATA,
    readPosterState,
    readScanPreview,
    scanKeysOf,
} from "@/lib/check-in";
import { pricesPageHref } from "@/lib/module-pages";
import { signInOptionsFor } from "@/lib/sign-in";

import { signOut } from "../account/actions";
import { SIGN_IN_API } from "../account/sign-in-api";
import { checkInNow } from "./actions";

/**
 * The desk poster's scan page (DEC-313, FD-VG2-2-Scan-Flow), in the
 * business's own look under its name alone (no menu, footer or sticky
 * bar) — never Saroh's. Signed out: the
 * site's own sign-in, a code to the phone or email; after that, this
 * phone remembers them (the site session). Signed in: one tap.
 *
 * `/in` is a private path: never cached, never indexed.
 */
export const metadata: Metadata = CHECK_IN_METADATA;

export default async function CheckInPage({
    params,
    searchParams,
}: CheckInPageProps) {
    const [{ domain }, sp] = await Promise.all([params, searchParams]);
    const keys = scanKeysOf(sp);
    const site = await getAccountSite(domain);
    const business = site?.snapshot.site.name ?? "";
    const look = lookOf(site?.snapshot.site.look);

    if (!keys.k && !keys.t) {
        // Opened with no key (typed or bookmarked): not an old poster.
        return <CheckInMessage kind="none" business={business} />;
    }
    const preview = await readScanPreview(keys);
    if (preview === "failed") {
        return <CheckInMessage kind="failed" business={business} />;
    }
    if (preview === "signed-out") {
        const poster = await readPosterState(keys);
        if (!poster)
            return <CheckInMessage kind="failed" business={business} />;
        if (poster.state !== "ok") {
            return <CheckInMessage kind={poster.state} business={business} />;
        }
        const options = await signInOptionsFor(business);
        // Name only the ways this site offers: email alone when phone codes are off.
        const byPhone =
            options.ways?.some((w) => w !== "EMAIL") ?? !!options.whatsapp;
        return (
            <CheckInSignInFrame>
                <LookSignIn
                    look={look}
                    options={options}
                    api={SIGN_IN_API}
                    lead={`${byPhone ? "Your phone number or email" : "Your email"}, and we send a 6-digit code. After today, this phone remembers you.`}
                />
            </CheckInSignInFrame>
        );
    }
    return (
        <CheckInScan
            first={preview}
            keys={keys}
            api={{ checkIn: checkInNow, signOut }}
            // "See memberships" for someone who isn't a member yet.
            membershipsHref={
                site ? pricesPageHref(site.snapshot.pages, site.modules) : null
            }
        />
    );
}
