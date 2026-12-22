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
import { PulseHero } from "./hero";
import {
    PulseClasses,
    PulseClosing,
    PulseCoaches,
    PulseFaq,
    PulseFirstClass,
    PulseFloor,
    PulseMembers,
    PulseNumbers,
    PulseVisit,
} from "./sections";
import { PulseTimetable } from "./timetable";

export { PULSE_CSS, pulseChrome, pulseRoot } from "./styles";

/**
 * The look's own component for a section, by its type and layout (DEC-317,
 * 22 Dec 2026): Pulse draws its board (`FD-VT-Pulse-Desk/Phone.dc.html`),
 * not the house blocks dressed. Undefined: the section has no Pulse
 * drawing and the house block draws it (module pages' Book, Prices and
 * Contact, a rich text, …).
 *
 * The plans, class packs and batches are drawn inside their own blocks
 * (which keep the reads, the sign-in and the pay sheets): those take the
 * look as `dress` and lay out with `./prices`.
 */
export function pulseSection(
    type: string,
    content: unknown,
    ctx: IronworksContext,
): ReactNode | undefined {
    const variant = (t: Parameters<typeof resolveVariant>[0]) =>
        resolveVariant(t, content, "live");
    switch (type) {
        case "hero":
            if (variant("hero") !== "fullBleed") return undefined;
            return (
                <PulseHero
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
            if (v === "steps") return <PulseFirstClass content={f} />;
            if (v === "band") return <PulseNumbers content={f} />;
            return undefined;
        }
        case "servicesList":
            if (variant("servicesList") !== "photoCards") return undefined;
            return (
                <PulseClasses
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
                <PulseTimetable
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
            const v = variant("person");
            if (v !== "team" && v !== "roster") return undefined;
            return <PulseCoaches content={content as RenderedPerson} />;
        }
        case "gallery":
            return <PulseFloor content={content as RenderedGallery} />;
        case "testimonials":
            return <PulseMembers content={content as RenderedTestimonials} />;
        case "visitUs":
        case "hours":
            return (
                <PulseVisit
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
                <PulseFaq
                    content={content as RenderedFaq}
                    askHref={ctx.askHref}
                />
            );
        case "cta":
            if (variant("cta") !== "photo") return undefined;
            return <PulseClosing content={content as RenderedCtaSection} />;
        default:
            return undefined;
    }
}
