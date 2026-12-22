import { QR_TILE_FILL, qrArt } from "@saroh/ui/lib/qr-art";
import { cn } from "@saroh/ui/lib/utils";
import { QrArt } from "@saroh/ui/qr-art";

import type { CheckInLook } from "@/lib/check-in/types";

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
 */
export function PosterArt({
    poster,
    business,
    link,
    origin,
    className,
}: {
    poster: CheckInLook["poster"];
    business: string;
    link: string | null;
    origin: string | null;
    className?: string;
}) {
    const brand = poster.style !== "plain";
    const headline = poster.headline.trim() || "Your headline";
    const art = link
        ? qrArt(link, { style: brand ? "branded" : "plain" })
        : null;
    return (
        <div
            data-poster={poster.style}
            className={cn(
                "flex aspect-[210/297] w-full flex-col justify-between overflow-hidden p-[7%] [container-type:inline-size]",
                brand
                    ? "bg-foreground text-background"
                    : "border border-border bg-card text-card-foreground",
                className,
            )}
        >
            <div>
                {poster.showLogo ? (
                    <p className="text-[6cqw] font-extrabold uppercase leading-none tracking-tight">
                        {business}
                    </p>
                ) : null}
                <p className="mt-[6cqw] text-[11cqw] font-extrabold uppercase leading-[0.95] tracking-tight [overflow-wrap:anywhere]">
                    {headline}
                </p>
            </div>
            <div className="flex items-end gap-[5cqw]">
                <div className="w-[42cqw] shrink-0 bg-card p-[2cqw]">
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
                        <p className="font-bold uppercase tracking-wide [overflow-wrap:anywhere]">
                            {shownAddress(origin)}
                        </p>
                    ) : null}
                </div>
            </div>
            {poster.showNoPhone && poster.noPhone ? (
                <p className="border-current/30 border-t pt-[3cqw] text-[3cqw]">
                    {poster.noPhone}
                </p>
            ) : (
                <span />
            )}
        </div>
    );
}
