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
    SiteLookId,
} from "@saroh/block-contract";
import { resolveVariant } from "@saroh/block-contract";
import type { ReactNode } from "react";

import type { PublicToday } from "../../blocks/on-today";
import type { PublicService } from "../../blocks/service-words";
import type { CreditFor } from "../../booking-flow/api";
import type { PublicVisit } from "../../lib/public-visit";
import type { PublicTimetable } from "../../lib/timetable-read";
import type { BusinessReach } from "../../reach-links";
import { KitScope } from "../kit-scope";
import type { LookHeroProps } from "./hero";
import { IronworksHero } from "./hero";
import type {
    LookClassesProps,
    LookClosingProps,
    LookCoachesProps,
    LookFaqProps,
    LookVisitProps,
} from "./sections";
import {
    IronworksClasses,
    IronworksClosing,
    IronworksCoaches,
    IronworksFaq,
    IronworksFirstClass,
    IronworksMembers,
    IronworksNumbers,
    IronworksRoom,
    IronworksVisit,
} from "./sections";
import type { LookTimetableProps } from "./timetable";
import { IronworksTimetable } from "./timetable";

export { IRONWORKS_CSS, ironworksRoot } from "./styles";

/** What a section of an Ironworks site is drawn with, beside its content. */
export interface IronworksContext {
    apiUrl: string;
    siteId?: string | null;
    bookHref?: string;
    askHref?: string | null;
    reach?: BusinessReach | null;
    siteName?: string | null;
    first: boolean;
    heroLevel: 1 | 2;
    now?: Date;
    /** A render's data, given; a live site reads its own. */
    services?: PublicService[];
    today?: PublicToday;
    timetable?: PublicTimetable;
    visit?: PublicVisit;
    credit?: CreditFor;
    /** The page's classes, for the strip under the opening hero. */
    stripIds?: readonly string[];
}

/**
 * The look's own component for a section, by its type and layout (DEC-317,
 * 22 Dec 2026): Ironworks draws its board, not the house blocks dressed.
 * Undefined: the section has no Ironworks drawing and the house block
 * draws it (module pages' Book, Prices and Contact, a rich text, …).
 *
 * The plans, class packs and batches are drawn inside their own blocks
 * (which keep the reads, the sign-in and the pay sheets): those take the
 * look as `dress` and lay out with `./prices`.
 */
export function ironworksSection(
    type: string,
    content: unknown,
    ctx: IronworksContext,
    own?: LookOwn,
): ReactNode | undefined {
    const node = sectionOf(type, content, ctx, own);
    return node === undefined || !own ? (
        node
    ) : (
        <KitScope look={own.look}>{node}</KitScope>
    );
}

/**
 * Another look drawn with these sections: its id (its kit: class names,
 * words, its sheet behind them) and every section its board draws its own
 * way. Fidelity to the board comes first (owner, 23 Dec 2026): a look
 * shares a section here only while the board's structure is the same, and
 * takes the slot with its own component the moment it is not. Its own
 * component shares the reads and the behaviour (`./data`, `useWeek`,
 * `useVisitPlace`, the blocks' actions), never the markup.
 */
export interface LookOwn {
    look: SiteLookId;
    Hero?: (props: LookHeroProps) => ReactNode;
    Coaches?: (props: LookCoachesProps) => ReactNode;
    FirstClass?: (props: { content: RenderedFeatures }) => ReactNode;
    Numbers?: (props: { content: RenderedFeatures }) => ReactNode;
    Classes?: (props: LookClassesProps) => ReactNode;
    Timetable?: (props: LookTimetableProps) => ReactNode;
    Gallery?: (props: { content: RenderedGallery }) => ReactNode;
    Members?: (props: { content: RenderedTestimonials }) => ReactNode;
    Visit?: (props: LookVisitProps) => ReactNode;
    Faq?: (props: LookFaqProps) => ReactNode;
    Closing?: (props: LookClosingProps) => ReactNode;
}

function sectionOf(
    type: string,
    content: unknown,
    ctx: IronworksContext,
    own?: LookOwn,
): ReactNode | undefined {
    const Hero = own?.Hero ?? IronworksHero;
    const Coaches = own?.Coaches ?? IronworksCoaches;
    const FirstClass = own?.FirstClass ?? IronworksFirstClass;
    const Numbers = own?.Numbers ?? IronworksNumbers;
    const Classes = own?.Classes ?? IronworksClasses;
    const Timetable = own?.Timetable ?? IronworksTimetable;
    const Gallery = own?.Gallery ?? IronworksRoom;
    const Members = own?.Members ?? IronworksMembers;
    const Visit = own?.Visit ?? IronworksVisit;
    const Faq = own?.Faq ?? IronworksFaq;
    const Closing = own?.Closing ?? IronworksClosing;
    const variant = (t: Parameters<typeof resolveVariant>[0]) =>
        resolveVariant(t, content, "live");
    switch (type) {
        case "hero": {
            const hero = content as RenderedHero;
            if (variant("hero") !== "fullBleed") return undefined;
            return (
                <Hero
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
            if (v === "steps") return <FirstClass content={f} />;
            if (v === "band") return <Numbers content={f} />;
            return undefined;
        }
        case "servicesList":
            if (variant("servicesList") !== "photoCards") return undefined;
            return (
                <Classes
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
                <Timetable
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
            return <Coaches content={p} bookHref={ctx.bookHref} />;
        }
        case "gallery":
            return <Gallery content={content as RenderedGallery} />;
        case "testimonials":
            return <Members content={content as RenderedTestimonials} />;
        case "visitUs":
        case "hours":
            return (
                <Visit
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
                <Faq content={content as RenderedFaq} askHref={ctx.askHref} />
            );
        case "cta": {
            const c = content as RenderedCtaSection;
            if (variant("cta") !== "photo") return undefined;
            return <Closing content={c} reach={ctx.reach} />;
        }
        default:
            return undefined;
    }
}
