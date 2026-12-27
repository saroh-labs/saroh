"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import type { SignInApi } from "./api";
import {
    askNameOf,
    foundLine,
    tellFound,
    useFound,
    useNameAsk,
} from "./name-step";
import { SignInSheet } from "./sign-in-sheet";

/** How long "We found your membership at …" stays. */
const FOUND_MS = 10_000;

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
    const found = useFound();
    const path = usePathname();
    // The line goes on its own after a while; closing it is never needed.
    useEffect(() => {
        if (!found) return;
        const timer = setTimeout(() => tellFound(null), FOUND_MS);
        return () => clearTimeout(timer);
    }, [found]);
    if (found && !customer) {
        return (
            <p
                role="status"
                data-found-line=""
                className="bg-site-surface text-site-fg border-site-border font-site-body fixed inset-x-0 top-3 z-[75] mx-auto flex w-fit max-w-[min(92vw,440px)] items-center gap-3 rounded-[var(--site-radius,10px)] border px-4 py-2.5 text-[14px] shadow-[0_8px_24px_hsl(var(--site-fg)/0.12)]"
            >
                {foundLine(found, businessName)}
                <button
                    type="button"
                    className="text-site-muted -my-2 -mr-2 min-h-11 px-2 underline underline-offset-2"
                    onClick={() => tellFound(null)}
                >
                    Close
                </button>
            </p>
        );
    }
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
