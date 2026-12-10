"use client";

import type { ReactNode } from "react";
import { useRef } from "react";

import type { LookId } from "@saroh/block-contract";

import { cn } from "../lib/utils";
import { LookIcon } from "../look-icons";

/**
 * The gallery's `carousel` (board FTT-Gallery B, DEC-295): the heading on
 * the page's column with two arrows at its end, and under it one row of
 * photos at the row's full height, each at its own shape, starting on the
 * column's left edge and running off the right edge of the page. The row
 * scrolls inside itself (never the page) and snaps; on a phone it is
 * swiped and the arrows are left out. Classic and the looks share it: the
 * looks hand in their own tiles (each opens the lightbox).
 *
 * The tiles are the caller's `<li>`s; a tile's photo takes
 * `CAROUSEL_PHOTO` for its height.
 */
export const CAROUSEL_PHOTO =
    "h-[22.5rem] w-auto max-w-[80vw] object-cover lg:h-[460px] lg:max-w-none";

export function GalleryCarousel({
    heading,
    look,
    children,
}: {
    heading: ReactNode;
    look?: LookId;
    children: ReactNode;
}) {
    const row = useRef<HTMLUListElement | null>(null);
    const move = (by: 1 | -1) => {
        const el = row.current;
        if (!el) return;
        const still =
            typeof window !== "undefined" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        el.scrollBy({
            left: by * el.clientWidth * 0.8,
            behavior: still ? "auto" : "smooth",
        });
    };
    const arrow =
        "border-site-border text-site-fg hover:bg-site-border/40 focus-visible:ring-site-accent focus-visible:ring-offset-site-bg inline-flex size-11 cursor-pointer items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 active:opacity-70";
    return (
        <section
            data-gallery-carousel=""
            data-site-look-gallery={look}
            className={cn(
                "text-site-fg w-full py-[var(--site-section-padding)]",
                // The column's side margin, Classic's or the look's.
                look
                    ? "[--gallery-gutter:var(--site-page-margin,20px)]"
                    : "[--gallery-gutter:1.25rem] sm:[--gallery-gutter:var(--site-page-margin)]",
            )}
        >
            <div className="max-w-site-content mx-auto mb-8 flex w-full items-end justify-between gap-6 px-[var(--gallery-gutter)]">
                <div className="min-w-0">{heading}</div>
                <div className="hidden shrink-0 gap-2 sm:flex">
                    <button
                        type="button"
                        aria-label="Earlier photos"
                        onClick={() => move(-1)}
                        className={arrow}
                    >
                        <span className="block rotate-180">
                            <LookIcon name="arrow" look={look} size={18} />
                        </span>
                    </button>
                    <button
                        type="button"
                        aria-label="More photos"
                        onClick={() => move(1)}
                        className={arrow}
                    >
                        <LookIcon name="arrow" look={look} size={18} />
                    </button>
                </div>
            </div>
            {/* Left padding lines the first photo up with the column; the
                right runs to the page's edge. */}
            <ul
                ref={row}
                className="flex snap-x snap-mandatory scroll-pl-[max(var(--gallery-gutter),calc((100%_-_var(--site-content-width,1280px))/2_+_var(--gallery-gutter)))] gap-[var(--site-grid-gap,1rem)] overflow-x-auto overscroll-x-contain pb-3 pl-[max(var(--gallery-gutter),calc((100%_-_var(--site-content-width,1280px))/2_+_var(--gallery-gutter)))] pr-[var(--gallery-gutter)]"
            >
                {children}
            </ul>
        </section>
    );
}
