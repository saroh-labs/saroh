import type { CtaAction, SiteChrome, SiteLookId } from "@saroh/block-contract";
import {
    ctaHref,
    defaultLookForTemplate,
    inPageNavigation,
    isGymLook,
    isLookId,
    siteStyleVariables,
} from "@saroh/block-contract";
import type {
    BusinessFacts,
    CompleteProfile,
    InstantiatedTemplate,
    TemplateContext,
    TemplateManifest,
    TemplateModulePageKind,
} from "@saroh/templates";
import {
    COMPLETE_PROFILES,
    COMPLETE_TEMPLATE_ID,
    completeProfile,
    completeProfileContext,
    completeTemplate,
    fillBusinessDetails,
    getTemplate,
    instantiateTemplate,
    listTemplates,
    LOOK_SHOWCASE_PALETTE,
    LOOK_SHOWCASE_TEMPLATE,
    presetSiteStyle,
    SHOWCASE_ONLY_TEMPLATES,
    STARTER_TEMPLATE_ID,
    templateFooterLineFor,
    templateModulePageKinds,
    templateProfileKey,
    templateStylePreset,
    withCompleteProfileSample,
    withGallerySample,
    withLookShowcase,
} from "@saroh/templates";
import type { JournalFeed } from "../blocks/journal";
import type { FrontDoor } from "../blocks/look-front";
import type { PacksFeed } from "../blocks/packs";
import type { PlansFeed } from "../blocks/plans";
import type { ProductGridFeed } from "../blocks/product-grid";
import type { PublicService } from "../blocks/service-words";
import { mediaBaseOf } from "../lib/image-sizes";
import type { PublicVisit } from "../lib/public-visit";
import type { SampleMember } from "../live/sample-member";
import type { ShopListingCard } from "../product/shop-listing";
import type { BusinessReach } from "../reach-links";
import { reachOf } from "../reach-links";
import type { Section } from "../section-renderer";
import type { SiteFooterContent } from "../site-chrome";
import type { SiteFixtures } from "../site-fixtures";
import type { SiteContact } from "../site-footer-contact";
import type { SiteHeaderAction, SiteNavItem } from "../site-header-menu";

import type { BriefColours } from "./brief-image";
import { briefImage, hslOf } from "./brief-image";
import type { TemplateFixture } from "./fixtures";
import {
    completeFixture,
    FIXTURE_NOW,
    FIXTURE_TIME_ZONE,
    STARTER_SAMPLES,
    TEMPLATE_FIXTURES,
} from "./fixtures";

/**
 * One page of a gallery template, ready to draw (industry templates U14):
 * the template instantiated for its sample business exactly as a new site
 * is (`instantiateTemplate`, every module it uses on), its colourway
 * resolved to `--site-*` variables by the same function publishing uses
 * (`siteStyleVariables`, `@saroh/block-contract`), the header's menu and
 * button and the footer as a published site's would be, and every bound
 * block's data from the sample business (`fixtures.ts`) instead of the API.
 *
 * Pure and synchronous: the page draws it, and `render.test.ts` holds every
 * gallery template's every page and colourway to building cleanly.
 *
 * Shared (`@saroh/site-blocks/showcase`, DEC-182) by the gallery's
 * `/template-renders` (`apps/saroh.app`) and a look's Preview in the
 * editor (`apps/app.saroh.in`, `look-preview.tsx`), which draws each
 * look's showcase template (`LOOK_SHOWCASE_TEMPLATE`) from it. No API, no
 * clock, nothing written.
 */

/** A template the gallery shows (KTD-6): the gallery's own rule. */
export function isGalleryTemplate(t: TemplateManifest): boolean {
    return (t.kinds?.length ?? 0) > 0 && t.sample !== undefined;
}

export function galleryTemplates(): TemplateManifest[] {
    return listTemplates().filter(isGalleryTemplate);
}

/** A page's name in a capture's file name: `/` is `home`, `/a/b` is `a-b`. */
export function pageFileName(path: string): string {
    const name = path.split("/").filter(Boolean).join("-");
    return name === "" ? "home" : name;
}

/**
 * A sample business's email: its host's first label at example.com
 * ("kesarsalon.saroh.app" → "kesarsalon@example.com"), as every seeded
 * business and customer is addressed.
 */
export function sampleEmail(host: string): string {
    return `${host.split(".")[0]}@example.com`;
}

/**
 * The build's public media address (`NEXT_PUBLIC_SITE_MEDIA_URL`), read as
 * written so Next inlines it; unset (tests, `next dev`, a build without
 * it): a template's own photos are drawn as their briefs.
 */
function showcaseMediaBase(): string | undefined {
    return mediaBaseOf(process.env.NEXT_PUBLIC_SITE_MEDIA_URL) ?? undefined;
}

/** The sample business's profile, as `instantiateTemplate` reads it. */
export function sampleContext(
    template: TemplateManifest,
    fixture: TemplateFixture | undefined = TEMPLATE_FIXTURES[template.id],
): TemplateContext {
    const sample = template.sample ?? { name: template.name, host: "" };
    return {
        organizationName: sample.name,
        // Every module it uses on, as the gallery lays it out.
        modules: ["WEBSITE", ...(template.uses ?? [])],
        // Named for the sample, on example.com (reserved, never delivered):
        // never an address that could be somebody's real inbox.
        ...(sample.host ? { contactEmail: sampleEmail(sample.host) } : {}),
        ...fixture?.context,
    };
}

/** What `/template-renders` lists, for the capture script. */
export interface TemplateRenderEntry {
    id: string;
    slug: string;
    name: string;
    styles: { id: string; name: string }[];
    pages: { path: string; title: string; file: string }[];
}

export function templateRenderIndex(): TemplateRenderEntry[] {
    return galleryTemplates().map((t) => ({
        id: t.id,
        slug: t.slug ?? t.id,
        name: t.name,
        styles: (t.styles ?? []).map((s) => ({ id: s.id, name: s.name })),
        pages: instantiateTemplate(t, sampleContext(t)).pages.map((p) => ({
            path: p.path,
            title: p.title,
            file: pageFileName(p.path),
        })),
    }));
}

export interface TemplateRender {
    templateId: string;
    styleId: string | null;
    /** The sample business's name: the header's and the footer's. */
    name: string;
    styleVariables: Record<string, string>;
    /**
     * The look it is drawn in (DEC-172, U16), for the editor's Look row
     * pictures; null for Classic.
     */
    look: SiteLookId | null;
    /** The colourway's header and footer layouts (KTD-6); null for today's. */
    chrome: SiteChrome | null;
    navigation: SiteNavItem[];
    action: SiteHeaderAction | null;
    shopServes: boolean;
    /**
     * How to ask the sample business, for the layouts that offer it (Ask
     * rows): its example.com email only, never a phone (honest by
     * construction). Null for a real business's render.
     */
    reach: BusinessReach | null;
    /**
     * The sample's contact details (its phone, email, socials, place and
     * hours), for the header's menu and the footer. Null: a sample with
     * none, or a business's own site, which reads its own.
     */
    contact: SiteContact | null;
    footer: SiteFooterContent | null;
    sections: Section[];
    /**
     * The hero's way in under a look, as a live site's page passes it
     * (`PageSections`): the booking page, for a business that books.
     */
    frontDoor: FrontDoor | null;
    journal?: JournalFeed;
    plans?: PlansFeed;
    packs?: PacksFeed;
    productGrids: (ProductGridFeed | undefined)[];
    fixtures: SiteFixtures;
    /**
     * The sample's signed-in member, for a render asked to draw one
     * (`fixtures.member`); absent from a business's own render.
     */
    member?: SampleMember;
}

/**
 * The business a template's preview is drawn for (DEC-216) in place of its
 * sample: the context a site made now would be instantiated with, its own
 * services, place and hours, and the facts "Fill in my details" puts in
 * (`GET …/template-preview`). The words the template leaves to its owner
 * stay the sample's, as a site made from it starts.
 */
export interface TemplateBusiness {
    context: TemplateContext;
    services: PublicService[];
    visit: Omit<PublicVisit, "closedDates"> | null;
    facts: BusinessFacts;
}

/** What a render is drawn from: a template, and the business it is for. */
interface RenderSample {
    template: TemplateManifest;
    /** The sample business's name: the header's and the footer's. */
    name: string;
    context: TemplateContext;
    fixture: TemplateFixture | undefined;
    /** The page entries of the site's menu, after its section entries. */
    menu: (
        built: InstantiatedTemplate,
        context: TemplateContext,
    ) => SiteNavItem[];
    /**
     * Whether each empty photo slot is drawn as its brief. The gallery
     * does, to show what the design is for. The starter does not: its
     * renders are a site on its first day, when it has no photograph, so a
     * slot draws nothing and a product has no picture, as on the live site.
     */
    briefsAsPhotos: boolean;
    /** The business a dressed template is shown as (Complete, KTD-7). */
    profile?: CompleteProfile;
}

/** The titles the module pages start with (`page-kinds.ts` in the API). */
const MODULE_PAGE_ENTRIES: Record<
    TemplateModulePageKind,
    { label: string; href: string }
> = {
    SHOP: { label: "Shop", href: "/shop" },
    BOOK: { label: "Book", href: "/book" },
    PRICES: { label: "Prices", href: "/prices" },
    CONTACT: { label: "Contact", href: "/contact" },
};

/**
 * The menu a starter site is made with (`site-create.ts`): Home, what the
 * business offers (Shop, Book, Prices), its other pages, Contact last.
 */
function starterMenu(
    template: TemplateManifest,
    context: TemplateContext,
    built: InstantiatedTemplate,
): SiteNavItem[] {
    const kinds = templateModulePageKinds(template, context);
    const entry = (kind: TemplateModulePageKind): SiteNavItem => ({
        ...MODULE_PAGE_ENTRIES[kind],
        kind,
    });
    const pages = built.pages.filter((p) => p.inMenu ?? !p.isHome);
    const item = (p: (typeof pages)[number]): SiteNavItem => ({
        label: p.title,
        href: p.path,
    });
    return [
        ...pages.filter((p) => p.isHome).map(item),
        ...kinds.filter((k) => k !== "CONTACT").map(entry),
        ...pages.filter((p) => !p.isHome).map(item),
        ...kinds.filter((k) => k === "CONTACT").map(entry),
    ];
}

/**
 * The sample a render id names: a gallery template (its one sample
 * business), or one of the starter's (`STARTER_SAMPLES`: `starter` for a
 * business with nothing switched on, `starter-shop`, `starter-salon`), which
 * are drawn from the starter new sites start from. Null for anything else.
 */
function renderSample(
    templateId: string,
    profileId: string | undefined,
): RenderSample | null {
    if (templateId === COMPLETE_TEMPLATE_ID) {
        // Any id it doesn't know is its first (Florist), never an error.
        const profile =
            completeProfile(profileId ?? "") ?? COMPLETE_PROFILES[0];
        return {
            template: completeTemplate,
            name: profile.sample.name,
            context: completeProfileContext(profile),
            fixture: completeFixture(profile),
            // The menu a site made from it starts with, for the business
            // it is drawn for (its module pages follow what it has on).
            menu: (built, context) =>
                starterMenu(completeTemplate, context, built),
            briefsAsPhotos: true,
            profile,
        };
    }
    const starter = STARTER_SAMPLES[templateId];
    if (starter) {
        const template = getTemplate(STARTER_TEMPLATE_ID);
        if (!template) return null;
        const context: TemplateContext = {
            organizationName: starter.name,
            ...starter.context,
        };
        return {
            template,
            name: starter.name,
            context,
            fixture: starter.fixture,
            menu: (built) => starterMenu(template, context, built),
            briefsAsPhotos: false,
        };
    }
    // A gallery template, or a look's showcase-only one (Prana, DEC-182).
    const template =
        galleryTemplates().find((t) => t.id === templateId) ??
        SHOWCASE_ONLY_TEMPLATES[templateId];
    if (!template) return null;
    return {
        template,
        name: template.sample?.name ?? template.name,
        context: sampleContext(template),
        fixture: TEMPLATE_FIXTURES[template.id],
        menu: () => [],
        briefsAsPhotos: true,
    };
}

/**
 * Build one page. `null` when the id names neither a gallery template nor a
 * starter sample, the template has no such colourway, or it lays down no
 * page at `path` for its sample business. `styleId` absent: the first
 * colourway (or none, for a template without; a profile's own for
 * Complete). `asked` (the look) absent: Classic, or a profile's own look;
 * otherwise the colourway in that look, its colours made safe as
 * publishing makes them (DEC-172, U16).
 */
export function templateRender(
    templateId: string,
    styleId: string | undefined,
    path: string,
    asked?: SiteLookId,
    /** Drawn for this business instead of the sample (DEC-216). */
    business?: TemplateBusiness,
    /**
     * A dressed template's business (Complete's profiles, KTD-7): its
     * colourway when none is asked for, its look when none is given, its
     * modules and its sample words. Unknown or absent: the first.
     */
    profileId?: string,
): TemplateRender | null {
    const sample = renderSample(templateId, profileId);
    if (!sample) return null;
    const { template, fixture, profile } = sample;
    // A template's own photos on this build's media host (as `siteImage`
    // reads it); a business's context brings its own from the API.
    const mediaBase = showcaseMediaBase();
    const context: TemplateContext = {
        ...(mediaBase ? { mediaBase } : {}),
        ...(business?.context ?? sample.context),
    };
    const name = business?.context.organizationName ?? sample.name;
    const preset = templateStylePreset(template, styleId ?? profile?.styleId);
    if (preset === null) return null;
    const look =
        asked ??
        (profile
            ? defaultLookForTemplate(
                  templateProfileKey(template.id, profile.id),
              )
            : // A template named after its look is drawn in it (DEC-317).
              isLookId(template.id)
              ? template.id
              : undefined);

    // A look's Preview draws its board's pages and colours (DEC-182, the
    // DEC-172 amendment of 22 Oct), its showcase template's only.
    // A frame's showcase (Prana, the Bakery); a gym look's template is
    // drawn as it is, in its own colourway (DEC-317).
    const frameShowcase =
        look !== undefined &&
        !isGymLook(look) &&
        LOOK_SHOWCASE_TEMPLATE[look] === template.id
            ? look
            : undefined;
    const showcase = frameShowcase !== undefined;
    const instantiated = instantiateTemplate(template, context);
    // A profile's sample words over the placeholders: a preview's only,
    // and only for the sample. Drawn for a business, the placeholders stay,
    // as a site made from it starts (KTD-6).
    const made =
        profile && !business
            ? withCompleteProfileSample(profile, instantiated)
            : instantiated;
    const built = showcase ? withLookShowcase(frameShowcase, made) : made;
    const page = built.pages.find((p) => p.path === path);
    if (!page) return null;
    const home = built.pages.find((p) => p.isHome) ?? page;

    const preStyle = presetSiteStyle(
        showcase
            ? {
                  ...preset?.style,
                  palette: LOOK_SHOWCASE_PALETTE[frameShowcase],
                  look: frameShowcase,
              }
            : (preset?.style ?? {}),
    );
    const styleVariables = siteStyleVariables(
        look ? { ...preStyle, look } : preStyle,
    );
    const colours: BriefColours = {
        ground: hslOf(styleVariables["--site-border"], "#e7e5e4"),
        ink: hslOf(styleVariables["--site-muted"], "#57534e"),
    };

    const sections: Section[] = page.sections.map((s, i) => {
        // The design's sample words over its placeholders (KTD-6).
        const content = withGallerySample(
            template.id,
            page.path,
            page.sections,
            i,
            { ...(s.content as Record<string, unknown>) },
        );
        // A real site's message form gets its Form when the site is made
        // (`site-create.ts`). A sample has none, and the block draws nothing
        // without one, so the sample names a form that is never sent.
        if (s.type === "enquiry" && !content.formId) {
            content.formId = "sample-form";
        }
        // A button by its action (a v2 button, the band's) is given its
        // address as publishing gives it; a sample has no pages to resolve.
        const button = content.button as
            { action?: CtaAction; href?: unknown } | undefined;
        if (button?.action && typeof button.href !== "string") {
            content.button = {
                ...button,
                href: ctaHref(button.action, () => undefined),
            };
        }
        // A closing band by its action (cta v2, the gym looks') likewise.
        const action = content.action as CtaAction | undefined;
        if (s.type === "cta" && action && typeof content.href !== "string") {
            content.href = ctaHref(action, () => undefined);
        }
        // What each plan includes is keyed by the business's own plans, so
        // a sample's rows come with its plans (the fixture), not the template.
        if (s.type === "plans" && fixture?.planIncludes && !business) {
            content.includes = fixture.planIncludes;
        }
        // The business's staff, address and town in the samples' places,
        // as "Fill in my details" puts them in (DEC-182).
        const own = business
            ? fillBusinessDetails(s.type, content, business.facts).content
            : content;
        return {
            type: s.type,
            content: sample.briefsAsPhotos
                ? drawBriefs(own, colours, s.type)
                : own,
        };
    });

    // What the sample business has on: the template's own list, or, for the
    // starter, the modules of the business it is drawn for. A business's
    // own: what it has on, and its services (the sample's while it has none).
    const uses =
        business || profile
            ? (context.modules ?? [])
            : (template.uses ?? context.modules ?? []);
    const ownServices = business?.services ?? [];
    const services =
        ownServices.length > 0 ? ownServices : (fixture?.services ?? []);
    // The sample's free times and timetable are its own people's: never
    // drawn as a business's.
    const sampleDay = business ? undefined : fixture;
    const books = uses.includes("APPOINTMENTS") && services.length > 0;
    const sells =
        uses.includes("COMMERCE") && (fixture?.products ?? []).length > 0;
    const action: SiteHeaderAction | null =
        books || (uses.includes("APPOINTMENTS") && sampleDay?.timetable)
            ? { label: "Book", href: "/book" }
            : sells
              ? { label: "Order", href: "/shop" }
              : null;

    return {
        templateId: template.id,
        styleId: preset?.id ?? null,
        name,
        styleVariables,
        look: look ?? null,
        chrome: preStyle.chrome ?? null,
        // A gallery template's site has no menu of its own yet: what it
        // publishes with is its home page's labelled sections
        // (`withInPageNavigation`). The starter and Complete start with a real menu of
        // its pages (`sample.menu`), which those sections lead.
        navigation: [
            ...inPageNavigation(home.sections),
            ...sample.menu(built, context),
        ],
        action,
        shopServes: sells,
        reach: business
            ? null
            : fixture?.contact
              ? reachOf({
                    phone: fixture.contact.phone,
                    email: fixture.contact.email ?? null,
                    social: [...(fixture.contact.social ?? [])],
                })
              : typeof context.contactEmail === "string"
                ? { phone: null, whatsapp: null, email: context.contactEmail }
                : null,
        contact: business ? null : (fixture?.contact ?? null),
        footer: footerOf(template, business ? undefined : fixture, context),
        sections,
        frontDoor:
            action?.href === "/book" ? { kind: "book", href: "/book" } : null,
        journal: fixture?.posts
            ? {
                  posts: fixture.posts.map(({ brief, ...post }) => ({
                      ...post,
                      ...(brief ? { image: briefImage(brief, colours) } : {}),
                  })),
                  basePath: "/blog",
              }
            : undefined,
        plans: fixture?.plans
            ? { plans: fixture.plans, joinHref: "/contact#enquiry" }
            : undefined,
        packs: fixture?.packs
            ? {
                  packs: fixture.packs,
                  payOnline: false,
                  askHref: "/contact#enquiry",
              }
            : undefined,
        productGrids: sections.map((s) =>
            s.type === "productGrid" && fixture?.products
                ? {
                      products: fixture.products.map((p) =>
                          productCard(
                              p,
                              colours,
                              // Plates set the name over the photo's foot.
                              (s.content as { variant?: unknown }).variant ===
                                  "plates"
                                  ? "upper"
                                  : "centre",
                              sample.briefsAsPhotos,
                          ),
                      ),
                      basePath: "/shop",
                  }
                : undefined,
        ),
        member: sampleDay?.member,
        fixtures: {
            services: ownServices.length > 0 ? ownServices : fixture?.services,
            visit: business
                ? (business.visit ?? undefined)
                : fixture?.visit
                  ? {
                        source: "business",
                        storeId: null,
                        name,
                        timezone: FIXTURE_TIME_ZONE,
                        ...fixture.visit,
                    }
                  : undefined,
            timetable: sampleDay?.timetable,
            batches: sampleDay?.batches,
            today: sampleDay?.today,
            slots: sampleDay?.slots,
            // A fixed weekday morning, not the clock (`fixtures.ts`).
            now: sampleDay?.now ?? FIXTURE_NOW,
        },
    };
}

/**
 * The footer a site made from the template starts with (`site-create.ts`),
 * its line the sample business's (`fixture.footer`) where the template
 * leaves one for the owner to write.
 */
function footerOf(
    template: TemplateManifest,
    fixture: TemplateFixture | undefined,
    context: TemplateContext,
): SiteFooterContent | null {
    const footer = template.footer;
    if (!footer) return null;
    // The template's own line, or the one it works out from the business
    // (the starter's, `footer.lineFrom`).
    const line = (
        fixture?.footer ??
        templateFooterLineFor(template, context) ??
        ""
    ).trim();
    const layout = footer.layout ?? "centre";
    if (line === "" && layout === "centre") return null;
    return { format: "markdown", value: line, layout };
}

function productCard(
    p: NonNullable<TemplateFixture["products"]>[number],
    colours: BriefColours,
    placement: "centre" | "upper",
    /** Draw its photograph as the brief; false, it has none yet. */
    photo = true,
): ShopListingCard {
    return {
        slug: p.slug,
        name: p.name,
        currency: "INR",
        price: p.price,
        mrp: null,
        priceFrom: false,
        image: photo
            ? {
                  url: briefImage(
                      p.brief,
                      colours,
                      { width: 1000, height: 1000 },
                      placement,
                  ),
                  alt: p.brief,
              }
            : null,
        variantTitles: [],
        blurb: p.blurb,
        soldOut: p.soldOut ?? false,
    };
}

/** How each kind of slot is shaped, roughly, so its words fit the crop. */
const SLOT_SIZES: Readonly<
    Partial<Record<string, { width: number; height: number }>>
> = {
    hero: { width: 1600, height: 1000 },
    person: { width: 800, height: 1000 },
};

/** A full-bleed hero's photo: the band's own shape on a computer. */
const FULL_BLEED_SIZE = { width: 1600, height: 840 } as const;

/**
 * Every image slot that has only a brief (KTD-5) given the brief as its
 * picture: the live site draws nothing there, the gallery shows what the
 * photograph will be. Recurses, so a project's or a gallery's briefs are
 * drawn too. Gallery only.
 */
export function drawBriefs(
    value: unknown,
    colours: BriefColours,
    type: string,
): unknown {
    if (Array.isArray(value)) {
        return value.map((v) => drawBriefs(v, colours, type));
    }
    if (typeof value !== "object" || value === null) return value;
    const out: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(value)) {
        out[key] = drawBriefs(v, colours, type);
    }
    const brief =
        typeof out.imageBrief === "string" ? out.imageBrief.trim() : "";
    if (!brief) return out;
    // Words are set over a full-bleed hero's photo, low down: keep the
    // brief at the top, clear of them. Shaped as the band is on a computer
    // (1440 by at most 760), so the picture is not cropped there and the
    // brief's top stays below the header drawn over it.
    const over = type === "hero" && out.variant === "fullBleed";
    const size = over
        ? FULL_BLEED_SIZE
        : (SLOT_SIZES[type] ?? { width: 1200, height: 900 });
    const image = {
        src: briefImage(brief, colours, size, over ? "top" : "centre"),
        alt: brief,
        ...size,
    };
    if (Array.isArray(out.images)) {
        // A lookbook's brief fills its row of tall looks, as its board does.
        if (out.images.length === 0) {
            out.images =
                out.variant === "lookbook"
                    ? [image, image, image, image]
                    : [image];
        }
    } else if (!(out.image as { src?: unknown } | undefined)?.src) {
        out.image = image;
    }
    return out;
}
