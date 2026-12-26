import type { LoadedSiteFaces } from "@saroh/site-blocks";
import { SiteThemeScope } from "@saroh/site-blocks";
import { QR_TILE_FILL, qrArt } from "@saroh/ui/lib/qr-art";
import { cn } from "@saroh/ui/lib/utils";
import { QrArt } from "@saroh/ui/qr-art";

import type { CheckInLook, PosterBrand } from "@/lib/check-in/types";

/** The poster's link: the scan page on the business's site, with its key. */
export function scanLink(origin: string, posterKey: string): string {
    return `${origin.replace(/\/$/, "")}/in?k=${encodeURIComponent(posterKey)}`;
}

/** The tablet's own link (never printed). */
export function tabletLink(origin: string, tabletKey: string): string {
    return `${origin.replace(/\/$/, "")}/in/tablet?key=${encodeURIComponent(tabletKey)}`;
}

/** The address under the code, for a camera that won't scan: no scheme. */
function shownAddress(origin: string): string {
    return `${origin.replace(/^https?:\/\//, "").replace(/\/$/, "")}/in`;
}

/**
 * The desk poster (FD-VG2-5-Customise): the business's name, the headline,
 * the code at least 50 mm wide on paper, how it works, and the no-phone
 * line — each part shown or hidden by the business. Never Saroh's name.
 * The same drawing is the live preview and the printed sheet.
 *
 * The brand and tablet styles are in the business's site look (DEC-313):
 * its hero colours, accent and faces, its logo, and its hero's photo when
 * the business shows the photo. Plain is black on white, for any printer.
 * With no site to read, the brand style is drawn in ink and paper.
 */
export function PosterArt({
    poster,
    business,
    link,
    origin,
    brand = null,
    faces,
    className,
}: {
    poster: CheckInLook["poster"];
    business: string;
    link: string | null;
    origin: string | null;
    brand?: PosterBrand | null;
    /** The merchant faces loaded (`SITE_FACES`); a server page hands them in. */
    faces?: LoadedSiteFaces;
    className?: string;
}) {
    const branded = poster.style !== "plain";
    const site = branded && brand ? brand : null;
    const headline = poster.headline.trim() || "Your headline";
    const art = link
        ? qrArt(link, { style: branded ? "branded" : "plain" })
        : null;
    const photo = site && poster.showPhoto ? site.photoUrl : null;
    const sheet = (
        <div
            data-poster={poster.style}
            data-poster-brand={site ? "site" : undefined}
            className={cn(
                "flex aspect-[210/297] w-full flex-col justify-between overflow-hidden [container-type:inline-size]",
                photo ? "pb-[7%]" : "p-[7%]",
                site
                    ? "bg-site-hero-bg font-site-body text-site-hero-fg"
                    : branded
                      ? "bg-foreground text-background"
                      : "border border-border bg-card text-card-foreground",
                className,
            )}
        >
            <div>
                {photo ? (
                    <div className="relative -mb-[4cqw] h-[27cqw] overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element -- the site's own photo, any host */}
                        <img
                            src={photo}
                            alt=""
                            className="size-full object-cover grayscale"
                        />
                        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-site-hero-bg" />
                    </div>
                ) : null}
                <div className={photo ? "px-[7%]" : undefined}>
                    {poster.showLogo ? (
                        <div className="flex items-center gap-[2cqw]">
                            {site?.logoUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element -- the business's logo, any host
                                <img
                                    src={site.logoUrl}
                                    alt=""
                                    className="size-[8cqw] shrink-0 object-contain"
                                />
                            ) : null}
                            <p
                                className={cn(
                                    "text-[6cqw] font-extrabold uppercase leading-none tracking-tight",
                                    site && "font-site-heading",
                                )}
                            >
                                {business}
                            </p>
                        </div>
                    ) : null}
                    <p
                        className={cn(
                            "mt-[6cqw] text-[11cqw] font-extrabold uppercase leading-[0.95] tracking-tight [overflow-wrap:anywhere]",
                            site && "font-site-heading text-site-accent",
                        )}
                    >
                        {headline}
                    </p>
                </div>
            </div>
            <div
                className={cn("flex items-end gap-[5cqw]", photo && "px-[7%]")}
            >
                <div
                    className={cn(
                        "w-[42cqw] shrink-0 p-[2cqw]",
                        site ? "bg-site-accent" : "bg-card",
                    )}
                >
                    {art ? (
                        <QrArt
                            art={art}
                            color={QR_TILE_FILL}
                            aria-label={`Check-in code: ${link ?? ""}`}
                        />
                    ) : (
                        <div className="aspect-square w-full bg-muted" />
                    )}
                </div>
                <div className="min-w-0 space-y-[2cqw] text-[3.4cqw] leading-snug">
                    <p>{poster.howItWorks}</p>
                    {poster.showAddress && origin ? (
                        <p
                            className={cn(
                                "font-bold uppercase tracking-wide [overflow-wrap:anywhere]",
                                site && "text-site-accent",
                            )}
                        >
                            {shownAddress(origin)}
                        </p>
                    ) : null}
                </div>
            </div>
            {poster.showNoPhone && poster.noPhone ? (
                <p
                    className={cn(
                        "border-current/30 border-t pt-[3cqw] text-[3cqw]",
                        photo && "mx-[7%]",
                    )}
                >
                    {poster.noPhone}
                </p>
            ) : (
                <span />
            )}
        </div>
    );
    return site ? (
        <SiteThemeScope
            name="check-in-poster"
            variables={site.variables}
            faces={faces}
            look={site.look ?? undefined}
        >
            {sheet}
        </SiteThemeScope>
    ) : (
        sheet
    );
}
