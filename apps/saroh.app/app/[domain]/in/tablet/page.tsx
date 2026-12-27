import type { Metadata } from "next";

import { CheckInMessage, CheckInTablet } from "@saroh/site-blocks";

import { TabletRefresh } from "@/components/check-in-tablet";
import { getAccountSite } from "@/lib/account-site";
import type { CheckInPageProps } from "@/lib/check-in";
import { CHECK_IN_METADATA, readTablet } from "@/lib/check-in";

/**
 * The tablet at the desk (DEC-313, "Tablet at the desk"): the check-in
 * code, new every minute so a photo of it stops working from home. Opened
 * once on the tablet from the link in Bookings › Check-in; it reloads
 * itself when the code changes.
 */
export const metadata: Metadata = CHECK_IN_METADATA;

export default async function TabletPage({
    params,
    searchParams,
}: CheckInPageProps) {
    const [{ domain }, sp] = await Promise.all([params, searchParams]);
    const key = typeof sp.key === "string" ? sp.key : "";
    const [site, tablet] = await Promise.all([
        getAccountSite(domain),
        readTablet(key),
    ]);
    const business = site?.snapshot.site.name ?? "";
    if (!tablet) {
        return (
            <>
                <CheckInMessage kind="failed" business={business} />
                <TabletRefresh inMs={30_000} />
            </>
        );
    }
    if (tablet.state !== "ok" || !tablet.code) {
        return (
            <>
                <CheckInMessage
                    kind={tablet.state === "off" ? "off" : "old"}
                    business={business}
                />
                <TabletRefresh inMs={30_000} />
            </>
        );
    }
    return (
        <>
            <CheckInTablet host={domain} code={tablet.code} />
            <TabletRefresh key={tablet.code} inMs={tablet.changesInMs + 500} />
        </>
    );
}
