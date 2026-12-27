"use client";

import type { RenderedHero } from "@saroh/block-contract";

import { DEFAULT_API_URL } from "../api-url";
import { EditableText } from "../editable-text";
import { openState, openStateText } from "../lib/opening-hours";
import type { PublicVisit } from "../lib/public-visit";
import { siteImage } from "../lib/site-image";
import { usePublicVisit } from "../lib/use-public-visit";
import { cn } from "../lib/utils";
import { HeroButtons } from "./hero-buttons";
import { HeroHeading } from "./hero-heading";
import type { HeroLevel } from "./hero-level";
import { PhoneText } from "./phone-text";

/**
 * The hero's `fullBleed` look (industry templates U2): the photo fills the
 * band edge to edge under a wash, and the headline, its line, the button and
 * an open-or-closed line sit over it, low on the left — the bakery design's
 * opening.
 *
 * THE WASH IS THE PAGE'S INK and the words its paper (`--site-fg` under
 * `--site-bg`), never a fixed black and white: on a light theme that is a
 * dark wash with light words, on a dark theme the reverse, and in both the
 * words keep their contrast with whatever is in the photo. Without a photo
 * yet (a template's brief, KTD-5) the band is the ink itself, so the hero
 * still reads; the pre-publish check asks for the photo.
 *
 * Under a gym look (DEC-317) the wash is the hero's own ground instead and
 * the words its ink (`--site-hero-bg`, `--site-hero-fg`, the pair every
 * hero is checked to read in): those looks' pages are dark, and the page's
 * ink would lay a pale fog over their dark gym photos. Classic and the
 * other looks keep the page's ink, as pinned.
 *
 * With `onToday` on, the line under the button says whether the business is
 * open now — "Open now · closes 3pm" — from the public visit read and the
 * one rule for it (`opening-hours.ts`). The panel of times On today draws
 * beside a centred or split hero does not fit over a photo, so this look
 * shows the line alone. No hours saved, or the read failed: no line, never
 * "Closed".
 *
 * When this hero opens the page, `PageSections` marks its wrapper and the
 * site header lies over the photo (`site-chrome.tsx`); the band leaves room
 * for it at the top.
 *
 * Drawn from `--site-*` only; gates G2 and G7 fail the build otherwise.
 */
export default function FullBleedHero({
    content,
    siteId,
    apiUrl = DEFAULT_API_URL,
    visit,
    now,
    priority = false,
    level = 1,
    ground = "page",
}: {
    content: RenderedHero;
    /** Whose colours wash the photo: the page's ink, or the hero's own. */
    ground?: "page" | "hero";
    /** `1` for the page's first hero, `2` for any later one (`hero.tsx`). */
    level?: HeroLevel;
    /** The page opens on this hero: its photo is fetched first. */
    priority?: boolean;
    /** The live site, for the open line's read. See `SectionRenderer`. */
    siteId?: string | null;
    apiUrl?: string;
    /** A sample place for the open line instead of fetching (catalog, tests). */
    visit?: PublicVisit;
    /** The moment "Open now" is worked out for. Tests pin it. */
    now?: Date;
}) {
    const { state } = usePublicVisit({
        siteId,
        apiUrl,
        given: visit,
        enabled: Boolean(content.onToday),
    });
    const place = state.kind === "ready" ? state.visit : null;
    const status =
        content.onToday && place
            ? openState(
                  place.hours,
                  now ?? new Date(),
                  place.timezone,
                  place.closedDates,
              )
            : null;
    const src = content.image?.src.trim();
    const own = ground === "hero";

    return (
        <section
            data-hero-look="fullBleed"
            // It paints its own ground (`site-craft.ts`): the section
            // after it starts a full padding down.
            data-site-ground={own ? "hero" : "photo"}
            className={cn(
                own
                    ? "bg-site-hero-bg text-site-hero-fg"
                    : "bg-site-fg text-site-bg",
                "relative isolate flex min-h-[min(88vh,760px)] w-full items-end overflow-hidden [[data-site-first-hero]_&]:pt-24",
            )}
        >
            {src ? (
                // Remote images from any tenant origin: a plain <img>, as
                // every hero's.
                <img
                    src={src}
                    alt={content.image?.alt ?? ""}
                    width={content.image?.width}
                    height={content.image?.height}
                    {...siteImage(priority ? "first-hero" : "below", {
                        src,
                        width: content.image?.width,
                        placeholder: content.image?.placeholder,
                        widths: content.image?.widths,
                        sizes: "100vw",
                        focus: content.image?.focus,
                    })}
                    className="absolute inset-0 -z-20 size-full object-cover"
                />
            ) : null}
            {/* The wash: deepest at the foot, where the words sit, and a
                lighter veil over the whole photo. */}
            <span
                aria-hidden="true"
                className={cn(
                    own
                        ? "from-site-hero-bg/85 via-site-hero-bg/45 to-site-hero-bg/25"
                        : "from-site-fg/85 via-site-fg/45 to-site-fg/25",
                    "absolute inset-0 -z-10 bg-gradient-to-t",
                )}
            />
            <div className="mx-auto w-full max-w-screen-xl px-5 py-[calc(var(--site-section-padding)*1.25)] sm:px-[var(--site-page-margin)]">
                <div className="max-w-[44rem]">
                    {status ? (
                        <p className="mb-4 flex items-center gap-2 text-[13.5px] font-semibold">
                            <span
                                aria-hidden="true"
                                className={cn(
                                    "inline-block size-2 rounded-full",
                                    // Over the photo's wash: the inverse
                                    // status (the accent without one).
                                    status.open
                                        ? "bg-site-status-inverse"
                                        : own
                                          ? "bg-site-hero-fg/60"
                                          : "bg-site-bg/60",
                                )}
                            />
                            {openStateText(status)}
                        </p>
                    ) : null}
                    <HeroHeading
                        level={level}
                        className="font-site-heading text-balance text-[clamp(calc(40px*var(--site-heading-scale)),8vw,calc(var(--site-display-size,88px)*var(--site-heading-scale)))] font-semibold leading-[1.02] tracking-[-0.035em]"
                    >
                        <EditableText field="heading">
                            {content.heading}
                        </EditableText>
                    </HeroHeading>
                    {content.subheading ? (
                        <p className="mt-4 max-w-[46ch] text-pretty text-base leading-[1.55] opacity-90 sm:text-lg">
                            <PhoneText
                                text={content.subheading}
                                field="subheading"
                                phone={content.phoneLine}
                            />
                        </p>
                    ) : null}
                    <HeroButtons
                        content={content}
                        surface={own ? "hero" : "photo"}
                        className="mt-8"
                    />
                </div>
            </div>
        </section>
    );
}
