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
import { FlowHero } from "./hero";
import {
    FlowClasses,
    FlowClosing,
    FlowFaq,
    FlowFirstClass,
    FlowMembers,
    FlowNumbers,
    FlowStudio,
    FlowTeachers,
    FlowVisit,
} from "./sections";
import { FlowTimetable } from "./timetable";

export { FLOW_CSS, flowChrome, flowRoot } from "./styles";

/** What a section of a Flow site is drawn with: the pilot's, as is. */
export type FlowContext = IronworksContext;

/**
 * The look's own component for a section, by its type and layout (DEC-317,
 * 22 Dec 2026): Flow draws its board, not the house blocks dressed.
 * Undefined: the section has no Flow drawing and the house block draws it
 * (module pages' Book, Prices and Contact, a rich text, …).
 *
 * The plans, class packs and batches are drawn inside their own blocks
 * (which keep the reads, the sign-in and the pay sheets): those take the
 * look as `dress` and lay out with `./prices`.
 */
export function flowSection(
    type: string,
    content: unknown,
    ctx: FlowContext,
): ReactNode | undefined {
    const variant = (t: Parameters<typeof resolveVariant>[0]) =>
        resolveVariant(t, content, "quiet");
    switch (type) {
        case "hero":
            if (variant("hero") !== "fullBleed") return undefined;
            return (
                <FlowHero
                    content={content as RenderedHero}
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
        case "features": {
            const f = content as RenderedFeatures;
            const v = variant("features");
            if (v === "steps") return <FlowFirstClass content={f} />;
            if (v === "band") return <FlowNumbers content={f} />;
            return undefined;
        }
        case "servicesList":
            if (variant("servicesList") !== "photoCards") return undefined;
            return (
                <FlowClasses
                    content={content as RenderedServicesList}
                    services={ctx.services}
                    timetable={ctx.timetable}
                    siteId={ctx.siteId}
                    apiUrl={ctx.apiUrl}
                    now={ctx.now}
                />
            );
        case "timetable": {
            const v = variant("timetable");
            if (v !== "days" && v !== "list") return undefined;
            return (
                <FlowTimetable
                    content={content as RenderedTimetable}
                    timetable={ctx.timetable}
                    services={ctx.services}
                    siteId={ctx.siteId}
                    apiUrl={ctx.apiUrl}
                    bookHref={ctx.bookHref}
                    credit={ctx.credit}
                    now={ctx.now}
                />
            );
        }
        case "person": {
            const p = content as RenderedPerson;
            if (!p.people?.length && variant("person") !== "team") {
                return undefined;
            }
            return <FlowTeachers content={p} />;
        }
        case "gallery":
            return <FlowStudio content={content as RenderedGallery} />;
        case "testimonials":
            return <FlowMembers content={content as RenderedTestimonials} />;
        case "visitUs":
        case "hours":
            return (
                <FlowVisit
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
                <FlowFaq
                    content={content as RenderedFaq}
                    askHref={ctx.askHref}
                />
            );
        case "cta":
            if (variant("cta") !== "photo") return undefined;
            return <FlowClosing content={content as RenderedCtaSection} />;
        default:
            return undefined;
    }
}
