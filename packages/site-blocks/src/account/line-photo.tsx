import { siteImage } from "../lib/site-image";
import { cn } from "../lib/utils";
import type { AccountLinePhoto } from "./model";

const BOX = { 40: "size-10", 48: "size-12", 64: "size-16" } as const;

/**
 * A product's photo beside its line (plan 2026-12-07-001 U2, U13), or the
 * accent's quiet square where it has none, so the lines stay in step.
 * Decorative: the line names the product.
 */
export function LinePhoto({
    photo,
    size = 48,
}: {
    photo: AccountLinePhoto | null | undefined;
    size?: keyof typeof BOX;
}) {
    return photo ? (
        <img
            src={photo.url}
            alt=""
            width={size}
            height={size}
            {...siteImage("below", { src: photo.url, sizes: `${size}px` })}
            className={cn("rounded-site-s shrink-0 object-cover", BOX[size])}
        />
    ) : (
        <span
            aria-hidden="true"
            className={cn(
                "rounded-site-s shrink-0 bg-[color-mix(in_srgb,hsl(var(--site-accent))_10%,hsl(var(--site-surface)))]",
                BOX[size],
            )}
        />
    );
}
