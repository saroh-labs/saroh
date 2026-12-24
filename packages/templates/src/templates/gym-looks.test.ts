import {
    defaultLookForTemplate,
    GYM_LOOK_IDS,
    LOOKS,
    parsePalette,
} from "@saroh/block-contract";
import { describe, expect, it } from "vitest";

import { instantiateTemplate } from "../instantiate";
import type { TemplateContext } from "../manifest";
import {
    getTemplate,
    isOfferedForNewSites,
    templatesForNewSites,
} from "../registry";
import { tradeOf } from "../suggest";
import { GYM_LOOK_PHOTOS } from "./gym-look-photos";
import { GYM_LOOK_GALLERY_SAMPLES, GYM_LOOK_TEMPLATES } from "./gym-looks";

const EVERYTHING: TemplateContext = {
    organizationName: "Sample Gym",
    modules: ["WEBSITE", "APPOINTMENTS", "PAYMENTS", "CLASS_PACKS"],
    serviceIds: ["svc-1", "svc-2"],
    hasClasses: true,
    hasPlace: true,
    hasHours: true,
    mediaBase: "https://media.example.test",
};
const NOTHING: TemplateContext = { organizationName: "Sample Gym" };

function types(ctx: TemplateContext, id: string): string[] {
    const template = getTemplate(id);
    if (!template) throw new Error(id);
    const home = instantiateTemplate(template, ctx).pages.find((p) => p.isHome);
    return (home?.sections ?? []).map((s) => s.type);
}

/** Ring's board counts its numbers before the memberships and coaches. */
function asBoard(id: string, order: string[]): string[] {
    if (id !== "ring") return order;
    const rest = order.filter((t, i) => !(t === "features" && i > 1));
    const at = rest.findIndex((t) => t === "plans" || t === "person");
    return [...rest.slice(0, at), "features", ...rest.slice(at)];
}

describe("the five gym templates (DEC-317)", () => {
    it("are one per gym look, named after it, and offered to new sites", () => {
        expect(GYM_LOOK_TEMPLATES.map((t) => t.id)).toEqual([...GYM_LOOK_IDS]);
        const offered = templatesForNewSites().map((t) => t.id);
        for (const id of GYM_LOOK_IDS) {
            expect(isOfferedForNewSites(id)).toBe(true);
            expect(offered).toContain(id);
            expect(getTemplate(id)?.kinds).toEqual(["gym"]);
            expect(tradeOf(getTemplate(id)?.kinds?.[0])).toBe("gym");
            // A site made from one starts in its look.
            expect(defaultLookForTemplate(id)).toBe(id);
        }
    });

    it.each(GYM_LOOK_IDS)(
        "%s lays down every board section with everything on",
        (id) => {
            expect(types(EVERYTHING, id)).toEqual(
                asBoard(id, [
                    "hero",
                    "features",
                    "servicesList",
                    "timetable",
                    // The weekly batches (DEC-315): the timetable's batches look.
                    "timetable",
                    "plans",
                    "person",
                    "features",
                    "gallery",
                    "testimonials",
                    "visitUs",
                    "faq",
                    "cta",
                ]),
            );
        },
    );

    it.each(GYM_LOOK_IDS)(
        "%s lays down nothing that reads a module that is off",
        (id) => {
            expect(types(NOTHING, id)).toEqual(
                asBoard(id, [
                    "hero",
                    "features",
                    "person",
                    "features",
                    "gallery",
                    "testimonials",
                    "hours",
                    "faq",
                    "cta",
                ]),
            );
            const template = getTemplate(id);
            if (!template) throw new Error(id);
            const paths = instantiateTemplate(template, NOTHING).pages.map(
                (p) => p.path,
            );
            expect(paths).toEqual(["/", "/coaches"]);
        },
    );

    it.each(GYM_LOOK_IDS)(
        "%s sends its buttons only to pages that are on",
        (id) => {
            const template = getTemplate(id);
            if (!template) throw new Error(id);
            const hrefs = (ctx: TemplateContext) =>
                JSON.stringify(instantiateTemplate(template, ctx).pages)
                    .match(/"href":"[^"]*"/g)
                    ?.map((h) => h.slice(8, -1)) ?? [];
            expect(hrefs(NOTHING)).not.toContain("/book");
            expect(hrefs(NOTHING)).toContain("/contact");
            expect(hrefs(EVERYTHING)).toContain("/book");
        },
    );

    it.each(GYM_LOOK_IDS)("%s's colours read at 4.5:1 in its look", (id) => {
        const palette = getTemplate(id)?.styles?.[0]?.style.palette;
        const result = parsePalette(palette, {
            accentFillContrast: LOOKS[id].colour.accentFillContrast,
        });
        expect(result.ok, JSON.stringify(result)).toBe(true);
    });

    it.each(GYM_LOOK_IDS)(
        "%s invents nobody on a live site: coaches and quotes are placeholders",
        (id) => {
            const template = getTemplate(id);
            if (!template) throw new Error(id);
            const text = JSON.stringify(
                instantiateTemplate(template, EVERYTHING).pages,
            );
            for (const sample of [
                ...GYM_LOOK_GALLERY_SAMPLES[id].coaches.map((c) => c.name),
                ...GYM_LOOK_GALLERY_SAMPLES[id].quotes.map((q) => q.quote),
            ]) {
                expect(text).not.toContain(sample);
            }
            expect(text).toContain("A placeholder.");
        },
    );

    it.each(GYM_LOOK_IDS)(
        "%s fills every photo slot with a credited Unsplash photo, brief kept",
        (id) => {
            const template = getTemplate(id);
            if (!template) throw new Error(id);
            const home = instantiateTemplate(template, EVERYTHING).pages.find(
                (p) => p.isHome,
            );
            const content = (type: string) =>
                home?.sections.find((s) => s.type === type)?.content as {
                    image?: { src: string };
                    imageBrief?: string;
                    images?: { src: string }[];
                    people?: { image?: { src: string } }[];
                };
            const person = content("person");
            const srcs = [
                content("hero").image?.src,
                person.image?.src,
                ...(person.people ?? []).map((p) => p.image?.src),
                ...(content("gallery").images ?? []).map((i) => i.src),
                content("cta").image?.src,
            ].filter(Boolean);
            const photos = GYM_LOOK_PHOTOS[id];
            // Flow's board draws three teachers; the fourth's photo sits
            // beside its first class.
            if (id === "flow") {
                srcs.push(
                    (
                        home?.sections.find((s) => s.type === "features")
                            ?.content as { image?: { src: string } }
                    ).image?.src,
                );
            }
            // Ring's board draws three coaches: its fourth photo waits for
            // an owner's fourth coach.
            expect(srcs).toHaveLength(
                1 + (id === "ring" ? 3 : 4) + photos.room.length + 1,
            );
            for (const src of srcs) {
                expect(src).toMatch(
                    /^https:\/\/media\.example\.test\/demo\/photo-[0-9a-f-]+\.jpg$/,
                );
            }
            expect(content("cta").imageBrief).toBeTruthy();
            expect(content("gallery").imageBrief).toBeTruthy();
            // The class cards start on the look's own class photos, never
            // the room's (round 3: they repeated the gallery).
            const cards = (
                content("servicesList") as {
                    photos?: { serviceId: string; image: { src: string } }[];
                }
            ).photos;
            expect(cards?.map((c) => c.image.src)).toEqual(
                photos.classes
                    .slice(0, 2)
                    .map((p) => `https://media.example.test/${p.key}`),
            );
        },
    );

    it.each(GYM_LOOK_IDS)(
        "%s keeps only the briefs where the deployment has no media host",
        (id) => {
            const template = getTemplate(id);
            if (!template) throw new Error(id);
            const { mediaBase: _, ...noHost } = EVERYTHING;
            const text = JSON.stringify(
                instantiateTemplate(template, noHost).pages,
            );
            expect(text).not.toContain("/demo/photo-");
            expect(text).toContain("imageBrief");
        },
    );

    it("uses no photo twice, and credits every photographer", () => {
        const all = Object.values(GYM_LOOK_PHOTOS).flatMap((p) => [
            p.hero,
            ...p.coaches,
            ...p.room,
            p.closing,
            ...p.classes,
        ]);
        expect(new Set(all.map((p) => p.key)).size).toBe(all.length);
        for (const p of all) {
            expect(p.alt.length).toBeGreaterThan(20);
            expect(p.creditName).toBeTruthy();
            expect(p.creditUrl).toMatch(/^https:\/\/unsplash\.com\/@/);
            expect(p.page).toMatch(/^https:\/\/unsplash\.com\/photos\//);
        }
    });
});
