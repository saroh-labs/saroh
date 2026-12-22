"use client";

import { usePathname, useRouter } from "next/navigation";

import type { SignInApi } from "./api";
import { askNameOf, useNameAsk } from "./name-step";
import { SignInSheet } from "./sign-in-sheet";

/** The desk poster's scan page, `/in`, or its tablet. */
export function onScanPage(path: string | null): boolean {
    return path !== null && /(^|\/)in(\/tablet)?\/?$/.test(path);
}

/**
 * "What's your name?", asked once after a first sign-in. Drawn by the
 * site's frame, not by the sign-in that found them: signing in redraws the
 * page as signed in, and that sign-in goes with it. Saved or closed, the
 * page is read again so the name shows.
 *
 * Never over the scan page: it is one tap and has its own "Not you?"; the
 * question waits for the next page they open.
 */
export function NameAsk({
    businessName,
    api,
}: {
    businessName: string;
    api: SignInApi;
}) {
    const router = useRouter();
    const customer = useNameAsk();
    const path = usePathname();
    if (!customer || onScanPage(path)) return null;
    return (
        <SignInSheet
            open
            nameFor={customer}
            options={{
                businessName,
                phone: null,
                challenge: { required: false, siteKey: null },
            }}
            api={api}
            onSignedIn={() => router.refresh()}
            onClose={() => askNameOf(null)}
        />
    );
}
