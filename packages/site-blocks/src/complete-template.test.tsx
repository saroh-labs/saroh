import {
    defaultLookForTemplate,
    lookFrame,
    siteStyleVariables,
    toRendered,
} from "@saroh/block-contract";
import type { InstantiatedTemplate } from "@saroh/templates";
import {
    COMPLETE_PROFILES,
    completeProfileContext,
    completeTemplate,
    instantiateTemplate,
    presetSiteStyle,
    templateProfileKey,
    templateStylePreset,
    withCompleteProfileSample,
} from "@saroh/templates";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PageSections } from "./section-renderer";
import { SiteTheme } from "./site-theme";

/**
 * The Complete template (layout library U10) drawn as a site draws it:
 * every page, for every business profile, in the profile's colourway and
 * look, on the server (no effects run, so no block reads the API). Once
 * as a preview shows it, with the profile's sample words, and once as a
 * new site starts, with the placeholders.
 */

function draw(
    built: InstantiatedTemplate,
    look: ReturnType<typeof defaultLookForTemplate>,
    siteName: string,
) {
    return built.pages.map((page) => ({
        path: page.path,
        html: renderToStaticMarkup(
            <PageSections
                sections={page.sections.map((s) => ({
                    type: s.type,
                    content: toRendered(
                        s.type,
                        s.type === "enquiry"
                            ? { ...(s.content as object), formId: "form_1" }
                            : s.content,
                        { resolvePage: () => undefined },
                    ),
                }))}
                siteName={siteName}
                look={look}
                bookHref="/book"
                apiUrl="https://api.test"
                siteId="site_complete"
            />,
        ),
    }));
}

describe("complete@1 draws every page for every profile", () => {
    for (const profile of COMPLETE_PROFILES) {
        const look = lookFrame(
            defaultLookForTemplate(
                templateProfileKey(completeTemplate.id, profile.id),
            ),
        );
        const ctx = completeProfileContext(profile);
        const built = instantiateTemplate(completeTemplate, ctx);

        it(`${profile.id}: its colourway resolves`, () => {
            const preset = templateStylePreset(
                completeTemplate,
                profile.styleId,
            );
            if (!preset) throw new Error(`no colourway ${profile.styleId}`);
            const sheet = renderToStaticMarkup(
                <SiteTheme
                    variables={siteStyleVariables(
                        presetSiteStyle({ ...preset.style, look }),
                    )}
                    look={look}
                />,
            );
            expect(sheet).toContain("--site-accent");
            expect(presetSiteStyle(preset.style).palette).toBeDefined();
        });

        it(`${profile.id}: a preview, in its sample words`, () => {
            const pages = draw(
                withCompleteProfileSample(profile, built),
                look,
                profile.sample.name,
            );
            expect(pages.map((p) => p.path)).toEqual(
                built.pages.map((p) => p.path),
            );
            for (const page of pages) {
                expect(page.html, page.path).not.toBe("");
                expect(page.html, page.path).not.toContain("A placeholder");
            }
            const home = pages[0].html;
            expect(home).toContain(profile.sample.name);
            expect(home).toContain(profile.sample.people[0].name);
        });

        it(`${profile.id}: a new site, in placeholders`, () => {
            const pages = draw(built, look, ctx.organizationName);
            for (const page of pages) expect(page.html, page.path).not.toBe("");
            expect(pages[0].html).toContain("A placeholder");
        });
    }
});
