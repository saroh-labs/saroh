import type {
    RenderedCtaSection,
    RenderedFaq,
    RenderedFeatures,
    RenderedGallery,
    RenderedHero,
    RenderedHours,
    RenderedPerson,
    RenderedServicesList,
    RenderedTestimonials,
    RenderedTimetable,
    RenderedVisitUs,
} from "@saroh/block-contract";
import { resolveVariant } from "@saroh/block-contract";
import type { ReactNode } from "react";

import type { IronworksContext } from "../ironworks";
import { RingHero } from "./hero";
import {
    RingClasses,
    RingClosing,
    RingCoaches,
    RingFaq,
    RingFirstClass,
    RingMembers,
    RingNumbers,
    RingRoom,
    RingVisit,
} from "./sections";
import { RingTimetable } from "./timetable";

/** What a section of a Ring site is drawn with: as an Ironworks one. */
export type RingContext = IronworksContext;

/**
 * The look's own component for a section, by its type and layout (DEC-317,
 * 22 Dec 2026): Ring draws its board, not the house blocks dressed, as
 * Ironworks does (`looks/ironworks`).
 * Undefined: the section has no Ring drawing and the house block
 * draws it (module pages' Book, Prices and Contact, a rich text, …).
 *
 * The plans, class packs and batches are drawn inside their own blocks
 * (which keep the reads, the sign-in and the pay sheets): those take the
 * look as `dress` and lay out with `./prices`.
 */
export function ringSection(
    type: string,
    content: unknown,
    ctx: RingContext,
): ReactNode | undefined {
    const variant = (t: Parameters<typeof resolveVariant>[0]) =>
        resolveVariant(t, content, "live");
    switch (type) {
        case "hero": {
            const hero = content as RenderedHero;
            if (variant("hero") !== "fullBleed") return undefined;
            return (
                <RingHero
                    content={hero}
                    level={ctx.heroLevel}
                    priority={ctx.first}
                    bookHref={ctx.bookHref}
                    siteId={ctx.siteId}
                    apiUrl={ctx.apiUrl}
                    today={ctx.today}
                    now={ctx.now}
                    stripIds={ctx.first ? ctx.stripIds : undefined}
                    services={ctx.services}
                />
            );
        }
        case "features": {
            const f = content as RenderedFeatures;
            const v = variant("features");
            if (v === "steps") return <RingFirstClass content={f} />;
            if (v === "band") return <RingNumbers content={f} />;
            return undefined;
        }
        case "servicesList":
            if (variant("servicesList") !== "photoCards") return undefined;
            return (
                <RingClasses
                    content={content as RenderedServicesList}
                    services={ctx.services}
                    siteId={ctx.siteId}
                    apiUrl={ctx.apiUrl}
                />
            );
        case "timetable": {
            const v = variant("timetable");
            if (v !== "days" && v !== "list") return undefined;
            return (
                <RingTimetable
                    content={content as RenderedTimetable}
                    timetable={ctx.timetable}
                    siteId={ctx.siteId}
                    apiUrl={ctx.apiUrl}
                    bookHref={ctx.bookHref}
                    credit={ctx.credit}
                />
            );
        }
        case "person": {
            // The board's cards are a team's; one person's page stays the
            // house block's.
            const p = content as RenderedPerson;
            if (!p.people?.length && variant("person") !== "team") {
                return undefined;
            }
            return <RingCoaches content={p} bookHref={ctx.bookHref} />;
        }
        case "gallery":
            return <RingRoom content={content as RenderedGallery} />;
        case "testimonials":
            return <RingMembers content={content as RenderedTestimonials} />;
        case "visitUs":
        case "hours":
            return (
                <RingVisit
                    content={content as RenderedVisitUs | RenderedHours}
                    siteId={ctx.siteId}
                    apiUrl={ctx.apiUrl}
                    visit={ctx.visit}
                    now={ctx.now}
                    reach={ctx.reach}
                    name={ctx.siteName}
                />
            );
        case "faq":
            return (
                <RingFaq
                    content={content as RenderedFaq}
                    askHref={ctx.askHref}
                />
            );
        case "cta": {
            const c = content as RenderedCtaSection;
            if (variant("cta") !== "photo") return undefined;
            return <RingClosing content={c} reach={ctx.reach} />;
        }
        default:
            return undefined;
    }
}
