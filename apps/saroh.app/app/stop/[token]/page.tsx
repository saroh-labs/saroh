import type { Metadata } from "next";

import { SiteTheme } from "@saroh/site-blocks";

import { EmailStopForm } from "@/components/email-stop-form";
import { getEmailStop } from "@/lib/email-stops";
import { SITE_FACES } from "@/lib/site-fonts";

/**
 * "Stop these emails" from a business's switchable email (DEC-305). On this
 * service's own apex, as the review page is: an email names no site, and a
 * business may have none, so there is no tenant host to choose. It wears
 * the business's site theme, never Saroh's brand.
 *
 * Opening it changes nothing: only the Stop button does (mail apps' own
 * one-click unsubscribe posts to the API directly). The link is a
 * credential: noindex, and no referrer.
 */
export const metadata: Metadata = {
    title: "Stop these emails",
    robots: { index: false, follow: false },
    referrer: "no-referrer",
};

const GONE = {
    missing: {
        title: "This link no longer works",
        body: "Look for a more recent email, or ask the business to stop them.",
    },
    unavailable: {
        title: "We couldn't open this",
        body: "Something went wrong on our side. Try the link again in a moment.",
    },
} as const;

export default async function StopPage({
    params,
}: {
    params: Promise<{ token: string }>;
}) {
    const { token } = await params;
    const result = await getEmailStop(token);

    if (!result.ok) {
        const copy = GONE[result.reason];
        return (
            <main className="min-h-screen bg-site-bg text-site-body">
                <section className="mx-auto w-full max-w-xl px-5 py-16 sm:px-8">
                    <h1 className="text-2xl font-bold tracking-tight text-site-fg">
                        {copy.title}
                    </h1>
                    <p className="mt-2 text-site-muted">{copy.body}</p>
                </section>
            </main>
        );
    }

    return (
        <main className="min-h-screen bg-site-bg text-site-body">
            {result.stop.theme ? (
                <SiteTheme variables={result.stop.theme} faces={SITE_FACES} />
            ) : null}
            <EmailStopForm token={token} stop={result.stop} />
        </main>
    );
}
