"use client";

import { useRouter } from "next/navigation";

import type { SignInApi } from "./api";
import { askNameOf, useNameAsk } from "./name-step";
import { SignInSheet } from "./sign-in-sheet";

/**
 * "What's your name?", asked once after a first sign-in. Drawn by the
 * site's frame, not by the sign-in that found them: signing in redraws the
 * page as signed in, and that sign-in goes with it. Saved or closed, the
 * page is read again so the name shows.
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
    if (!customer) return null;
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
