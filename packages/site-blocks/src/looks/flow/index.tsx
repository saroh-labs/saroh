import type {
    RenderedCtaSection,
    RenderedFeatures,
    RenderedGallery,
    RenderedServicesList,
    RenderedTestimonials,
} from "@saroh/block-contract";
import { resolveVariant } from "@saroh/block-contract";
import type { ReactNode } from "react";

import type { IronworksContext } from "../ironworks";
import { ironworksSection } from "../ironworks";
import { LOOK_KITS } from "../kit";
import { FlowHero } from "./hero";
import {
    FlowClasses,
    FlowClosing,
    FlowFirstClass,
    FlowMembers,
    FlowNumbers,
    FlowStudio,
    FlowTeachers,
    FlowVisit,
} from "./sections";

export { FLOW_CSS, flowChrome, flowRoot } from "./styles";

/**
 * Flow's own component for a section (DEC-317, 22 Dec 2026): its board,
 * not the house blocks dressed. The week, the questions, the memberships,
 * packs and batches are the ones Ironworks draws (`looks/ironworks`),
 * under Flow's class names and so its own sheet (`./styles`). Its own
 * drawing where its board's structure is its own: the opening, the first
 * class beside a photo, the classes with each one's next time, the
 * teachers, the numbers, the studio's photos with a caption, what members
 * said, the visit with its hours said in runs, and the closing call.
 * Undefined: the house block draws the section.
 */
export function flowSection(
    type: string,
    content: unknown,
    ctx: IronworksContext,
): ReactNode | undefined {
    const kit = LOOK_KITS.flow;
    if (!kit) return undefined;
    const variant = (t: Parameters<typeof resolveVariant>[0]) =>
        resolveVariant(t, content, "quiet");
    const reads = { siteId: ctx.siteId, apiUrl: ctx.apiUrl, now: ctx.now };
    switch (type) {
        case "features": {
            const f = content as RenderedFeatures;
            const v = variant("features");
            if (v === "steps") return <FlowFirstClass content={f} />;
            return v === "band" ? <FlowNumbers content={f} /> : undefined;
        }
        case "servicesList":
            return variant("servicesList") === "photoCards" ? (
                <FlowClasses
                    {...reads}
                    content={content as RenderedServicesList}
                    services={ctx.services}
                    timetable={ctx.timetable}
                />
            ) : undefined;
        case "gallery":
            return <FlowStudio content={content as RenderedGallery} />;
        case "testimonials":
            return <FlowMembers content={content as RenderedTestimonials} />;
        case "visitUs":
        case "hours":
            return (
                <FlowVisit
                    {...reads}
                    content={content as never}
                    visit={ctx.visit}
                    reach={ctx.reach}
                    name={ctx.siteName}
                />
            );
        case "cta":
            return variant("cta") === "photo" ? (
                <FlowClosing content={content as RenderedCtaSection} />
            ) : undefined;
        default:
            return ironworksSection(type, content, ctx, {
                kit,
                Hero: FlowHero,
                Coaches: FlowTeachers,
            });
    }
}
