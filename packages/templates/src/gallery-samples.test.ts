import { describe, expect, it } from "vitest";

import { GALLERY_SAMPLES } from "./gallery-samples";
import { instantiateTemplate } from "./instantiate";
import { SHOWCASE_ONLY_TEMPLATES } from "./look-showcase";
import type { TemplateContext, TemplateManifest } from "./manifest";
import { listTemplates } from "./registry";
import { gallerySampleIn, isGallerySample } from "./sample-words";
import { completeTemplate } from "./templates/complete";
import {
    COMPLETE_PROFILES,
    completeProfileContext,
    withCompleteProfileSample,
} from "./templates/complete-profiles";

/**
 * The gallery's sample words (KTD-6) never reach a site through its
 * creation. Every template the gallery shows has its design's words for
 * the render, and a merchant's site made from it — whatever the business
 * has switched on — carries none of them: it keeps the placeholders the
 * owner replaces.
 *
 * Since DEC-182 there is one other way in, and only by the owner's choice:
 * "Use this look with its starter content" copies a showcase template's
 * pages, sample words and all, into the draft. That path is tested on its
 * own (`look-showcase.test.ts`), with the pre-publish check's matcher.
 */

/** A template the gallery shows: the render route's own rule. */
const gallery = listTemplates().filter(
    (t) => (t.kinds?.length ?? 0) > 0 && t.sample !== undefined,
);

/** Every string inside a value, however deep. */
function strings(value: unknown): string[] {
    if (typeof value === "string") return [value];
    if (Array.isArray(value)) return value.flatMap(strings);
    if (value && typeof value === "object") {
        return Object.values(value).flatMap(strings);
    }
    return [];
}

/**
 * A merchant's business, as fully set up as the API could pass it: every
 * module the template uses on, a tagline, an email and services — so every
 * conditional section is laid down and could carry a sample if one leaked.
 */
function merchant(t: TemplateManifest): TemplateContext {
    return {
        organizationName: "Asha's Corner",
        modules: ["WEBSITE", ...(t.uses ?? [])],
        tagline: "A line the owner wrote",
        contactEmail: "owner@example.com",
        serviceIds: ["svc-1", "svc-2"],
    };
}

/**
 * The sample's distinctive words: every piece of text long enough to be
 * the sample's own (a name, a sentence, a figure), not a word any site
 * might use ("Strength", "2019").
 */
function sampleWords(sample: unknown): string[] {
    return [...new Set(strings(sample))].filter((s) => s.trim().length >= 8);
}

/** A text's pieces: the runs between tags, and between line breaks. */
function runsOf(text: string): string[] {
    return text
        .split(/<[^>]*>|\n/)
        .map((r) => r.trim())
        .filter(Boolean);
}

/** Whether any of the words reach a site's text: the test below's rule. */
function leaked(words: string[], texts: string[]): string[] {
    const site = texts.join("\n");
    const runs = new Set(texts.flatMap(runsOf));
    return words.filter((word) =>
        word.length >= 40 ? site.includes(word) : runs.has(word),
    );
}

describe("gallery samples (KTD-6)", () => {
    it("gives every gallery template its design's words, footer line and all", () => {
        // Nine industry templates and the five gym looks' (DEC-317).
        expect(gallery.length).toBe(14);
        for (const t of gallery) {
            expect(Object.hasOwn(GALLERY_SAMPLES, t.id), t.id).toBe(true);
            const sample = GALLERY_SAMPLES[t.id];
            expect(sample.footer.trim(), t.id).not.toBe("");
            // The sample's line is not the owner's placeholder line.
            expect(sample.footer, t.id).not.toBe(t.footer?.line);
        }
    });

    it("names only gallery templates, and the looks' showcase", () => {
        const ids = [
            ...gallery.map((t) => t.id),
            ...Object.keys(SHOWCASE_ONLY_TEMPLATES),
        ].sort();
        expect(Object.keys(GALLERY_SAMPLES).sort()).toEqual(ids);
    });

    it.each(gallery.map((t) => [t.id, t] as const))(
        "lays none of %s's sample words on a site made from it",
        (_id, t) => {
            const words = sampleWords(GALLERY_SAMPLES[t.id]);
            expect(words.length).toBeGreaterThan(0);
            for (const ctx of [
                merchant(t),
                { organizationName: "Asha's Corner" },
            ]) {
                const built = instantiateTemplate(t, ctx);
                const texts = [
                    ...built.pages.flatMap((p) =>
                        p.sections.flatMap((s) => strings(s.content)),
                    ),
                    t.footer?.line ?? "",
                ];
                const site = texts.join("\n");
                const runs = new Set(texts.flatMap(runsOf));
                for (const word of words) {
                    // A sentence anywhere; a short value (a name, a figure)
                    // as a piece of text of its own, so a placeholder's
                    // "for example, Registered dietician · Pune" is not it.
                    if (word.length >= 40) {
                        expect(site, `${t.id}: "${word}"`).not.toContain(word);
                    } else {
                        expect(runs.has(word), `${t.id}: "${word}"`).toBe(
                            false,
                        );
                    }
                }
            }
        },
    );
});

/*
 * The Complete template's profiles (layout library U10): each profile's
 * sample words dress a preview only. A site made from the template, for a
 * business of any trade with everything on, or with nothing on, carries
 * none of any profile's words.
 */
describe("Complete's profile samples (KTD-6)", () => {
    it.each(COMPLETE_PROFILES.map((p) => [p.id, p] as const))(
        "lays none of %s's sample words on a site made from it",
        (_id, profile) => {
            const words = sampleWords(profile.sample);
            expect(words.length).toBeGreaterThan(10);
            for (const ctx of [
                {
                    ...completeProfileContext(profile),
                    organizationName: "Asha's Corner",
                    tagline: "A line the owner wrote",
                    contactEmail: "owner@example.com",
                },
                { organizationName: "Asha's Corner", trade: profile.kinds[0] },
            ]) {
                const built = instantiateTemplate(completeTemplate, ctx);
                const texts = [
                    ...built.pages.flatMap((p) =>
                        p.sections.flatMap((s) => strings(s.content)),
                    ),
                    completeTemplate.footer?.line ?? "",
                ];
                expect(leaked(words, texts), profile.id).toEqual([]);
            }
        },
    );
});

/*
 * The pre-publish check's matcher (`sample-words.ts`) knows every
 * profile's words, as it knows the gallery's: a preview's page held in a
 * draft would be named block by block, and a site made from Complete is
 * named for none.
 */
describe("Complete's profile samples and the pre-publish matcher", () => {
    it.each(COMPLETE_PROFILES.map((p) => [p.id, p] as const))(
        "names %s's sample words, and none on a site made from Complete",
        (_id, profile) => {
            const built = instantiateTemplate(
                completeTemplate,
                completeProfileContext(profile),
            );
            const named = withCompleteProfileSample(profile, built)
                .pages.flatMap((p) => p.sections)
                .flatMap((s) => {
                    const found = gallerySampleIn(strings(s.content));
                    return found ? [found] : [];
                });
            expect(named.length).toBeGreaterThan(2);
            expect(named.every((f) => f.templateId === "complete")).toBe(true);
            const made = instantiateTemplate(completeTemplate, {
                ...completeProfileContext(profile),
                organizationName: "Asha's Corner",
                tagline: "A line the owner wrote",
                contactEmail: "owner@example.com",
            });
            for (const p of made.pages) {
                for (const s of p.sections) {
                    expect(
                        gallerySampleIn(strings(s.content)),
                        `${profile.id}${p.path} ${s.type}`,
                    ).toBeNull();
                }
            }
        },
    );
});

/**
 * What a profile's preview draws in its bound blocks (`sample.bound`: the
 * shop, classes, plans, packs, posts and place) is a sample business's
 * too: the matcher knows each name, line and title.
 */
describe("Complete's bound sample data and the pre-publish matcher", () => {
    it.each(COMPLETE_PROFILES.map((p) => [p.id, p] as const))(
        "knows %s's services, products, classes, plans, packs and posts",
        (_id, profile) => {
            const { bound } = profile.sample;
            const words = [
                bound.address,
                ...bound.services.flatMap((s) => [s.name, s.description]),
                ...bound.products.flatMap((p) => [p.name, p.blurb, p.brief]),
                ...bound.classes.map((c) => c.name),
                ...bound.plans.flatMap((p) => [p.name, p.description]),
                ...bound.packs.flatMap((p) => [p.name, p.description]),
                ...bound.posts.flatMap((p) => [p.title, p.excerpt]),
            ];
            expect(words.length).toBeGreaterThan(5);
            for (const w of words) {
                expect(isGallerySample(w), w).toBe(true);
            }
        },
    );
});
