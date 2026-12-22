import { FailedState } from "@saroh/ui/data-state";
import { couldntLoad } from "@saroh/ui/lib/state-copy";

import { PosterArt, scanLink } from "@/components/bookings/check-in/poster-art";
import { PrintOnOpen } from "@/components/bookings/check-in/print-on-open";
import { readPosterBrand } from "@/lib/check-in/brand";
import { organizationName } from "@/lib/check-in/org-name";
import { readCheckInSettings } from "@/lib/check-in/service";
import { readWebAddressLinks } from "@/lib/sites/share-links-read";
import { SITE_FACES } from "@/lib/sites/site-fonts";

/**
 * The desk poster on its own, sized to its paper (DEC-313): Print opens the
 * print window; Download PDF opens it too, to Save as PDF. Anyone who can
 * see Bookings can print the current poster (a torn one needs replacing).
 */
export const metadata = { title: "Check-in poster" };

export default async function CheckInPosterPage({
    searchParams,
}: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const [sp, settings, links, business, brand] = await Promise.all([
        searchParams,
        readCheckInSettings().catch(() => null),
        readWebAddressLinks(),
        organizationName(),
        readPosterBrand(),
    ]);
    if (!settings || !links) {
        return (
            <FailedState
                title={couldntLoad("the poster")}
                retryHref="/bookings/check-in/poster"
            />
        );
    }
    const poster = settings.look.poster;
    return (
        <div className="mx-auto max-w-[210mm] p-6 print:p-0">
            {/* The shell hides itself in print; the paper is the poster's size. */}
            <style>{`@page { size: ${poster.size} portrait }`}</style>
            <p className="mb-4 text-sm text-muted-foreground print:hidden">
                {sp.print === "pdf"
                    ? "In the print window, pick Save as PDF."
                    : `Print on ${poster.size}, in colour for a brand poster.`}
            </p>
            <div data-print-poster="">
                <PosterArt
                    poster={poster}
                    business={business}
                    link={scanLink(links.origin, settings.posterKey)}
                    origin={links.origin}
                    brand={brand}
                    faces={SITE_FACES}
                    className="[print-color-adjust:exact]"
                />
            </div>
            {sp.print ? <PrintOnOpen /> : null}
        </div>
    );
}
