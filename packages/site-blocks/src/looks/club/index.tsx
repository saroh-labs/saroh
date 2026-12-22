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
import { ClubHero } from "./hero";
import {
    ClubClosing,
    ClubCoaches,
    ClubFaq,
    ClubFirstVisit,
    ClubFloors,
    ClubMembers,
    ClubNumbers,
    ClubRoom,
    ClubVisit,
} from "./sections";
import { ClubTimetable } from "./timetable";

export { CLUB_CSS, clubChrome, clubRoot } from "./styles";

/**
 * The look's own component for a section, by its type and layout (DEC-317,
 * 22 Dec 2026), as Ironworks' is (`looks/ironworks`): Club draws its board,
 * not the house blocks dressed. Undefined: the section has no Club drawing
 * and the house block draws it (module pages' Book, Prices and Contact, a
 * rich text, …).
 *
 * The plans, class packs and batches are drawn inside their own blocks
 * (which keep the reads, the sign-in and the pay sheets): those take the
 * look as `dress` and lay out with `./prices`.
 */
export function clubSection(
    type: string,
    content: unknown,
    ctx: IronworksContext,
): ReactNode | undefined {
    const variant = (t: Parameters<typeof resolveVariant>[0]) =>
        resolveVariant(t, content, "folio");
    switch (type) {
        case "hero":
            if (variant("hero") !== "fullBleed") return undefined;
            return (
                <ClubHero
                    content={content as RenderedHero}
                    level={ctx.heroLevel}
                    priority={ctx.first}
                />
            );
        case "features": {
            const f = content as RenderedFeatures;
            const v = variant("features");
            if (v === "steps") return <ClubFirstVisit content={f} />;
            if (v === "band") return <ClubNumbers content={f} />;
            return undefined;
        }
        case "servicesList":
            if (variant("servicesList") !== "photoCards") return undefined;
            return (
                <ClubFloors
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
                <ClubTimetable
                    content={content as RenderedTimetable}
                    timetable={ctx.timetable}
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
            if (!p.people?.length && variant("person") !== "roster") {
                return undefined;
            }
            return <ClubCoaches content={p} bookHref={ctx.bookHref} />;
        }
        case "gallery":
            return <ClubRoom content={content as RenderedGallery} />;
        case "testimonials":
            return <ClubMembers content={content as RenderedTestimonials} />;
        case "visitUs":
        case "hours":
            return (
                <ClubVisit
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
                <ClubFaq
                    content={content as RenderedFaq}
                    askHref={ctx.askHref}
                />
            );
        case "cta":
            if (variant("cta") !== "photo") return undefined;
            return <ClubClosing content={content as RenderedCtaSection} />;
        default:
            return undefined;
    }
}
