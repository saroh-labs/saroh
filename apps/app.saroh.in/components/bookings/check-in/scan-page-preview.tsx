import { SiteThemeScope } from "@saroh/site-blocks";
import { cn } from "@saroh/ui/lib/utils";

import { useSiteFaces } from "@/components/sites/looks/site-faces";
import type { CheckInLook, PosterBrand } from "@/lib/check-in/types";

/**
 * The page after a scan, as a member sees it (FD-VG2-5-Customise, 7): a
 * sample member, with only the parts the business shows, in the business's
 * site look (DEC-313) as the site draws it. With no site to read, plainly.
 */
export function ScanPagePreview({
    page,
    business,
    brand = null,
}: {
    page: CheckInLook["scanPage"];
    business: string;
    brand?: PosterBrand | null;
}) {
    const faces = useSiteFaces();
    const site = !!brand;
    const card = cn(
        "rounded-lg border p-3 text-sm",
        site ? "border-site-border" : "border-current/30",
    );
    const body = (
        <div
            data-scan-brand={site ? "site" : undefined}
            className={cn(
                "space-y-4 rounded-xl p-6",
                site
                    ? "bg-site-bg font-site-body text-site-body"
                    : "bg-foreground text-background",
            )}
        >
            <div className="flex items-center gap-2">
                {brand?.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- the business's logo, any host
                    <img
                        src={brand.logoUrl}
                        alt=""
                        className="size-7 shrink-0 object-contain"
                    />
                ) : null}
                <p
                    className={cn(
                        "text-sm font-semibold uppercase tracking-wide",
                        site && "font-site-heading text-site-fg",
                    )}
                >
                    {business}
                </p>
            </div>
            <p
                data-ph-unmask=""
                className={cn(
                    "text-xs uppercase tracking-[0.12em]",
                    site ? "text-site-muted" : "opacity-80",
                )}
            >
                Checked in · 6:42 pm
            </p>
            <p
                data-ph-unmask=""
                className={cn(
                    "text-4xl font-extrabold uppercase tracking-tight",
                    site && "font-site-heading text-site-fg",
                )}
            >
                You’re in.
            </p>
            {page.greeting ? (
                <p
                    data-ph-unmask=""
                    className={cn(
                        "text-lg font-semibold",
                        site && "text-site-fg",
                    )}
                >
                    Good evening, Kabir.
                </p>
            ) : null}
            {page.classToday ? (
                <p data-ph-unmask="" className={card}>
                    Your class today: Evening powerlifting, 7:00 pm. Your place
                    is marked Came.
                </p>
            ) : null}
            {page.daysLeft ? (
                <p data-ph-unmask="" className="text-sm">
                    Membership: 23 days left · renews 13 Jan.
                </p>
            ) : null}
            {page.visitsThisMonth ? (
                <p data-ph-unmask="" className="text-sm">
                    This month: 12 visits.
                </p>
            ) : null}
            {page.messageOn && page.message.trim() ? (
                <p className="text-sm">{page.message}</p>
            ) : null}
        </div>
    );
    return (
        <section
            aria-label="Preview of the page after a scan"
            className="min-w-0 space-y-2"
        >
            <p data-ph-unmask="" className="text-sm text-muted-foreground">
                Preview · a sample member
            </p>
            {brand ? (
                <SiteThemeScope
                    name="check-in-scan"
                    variables={brand.variables}
                    faces={faces}
                    look={brand.look ?? undefined}
                >
                    {body}
                </SiteThemeScope>
            ) : (
                body
            )}
        </section>
    );
}
