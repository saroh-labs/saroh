import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import {
    fullLookOf,
    lookScope,
    PageSections,
    SiteChromeFrame,
    SiteTheme,
} from "@saroh/site-blocks";

import { env } from "@/env";
import { SITE_FACES } from "@/lib/site-fonts";
import { templateRendersAllowed } from "@/lib/template-renders/guard";
import { templateProfileOf } from "@/lib/template-renders/profile";
import { rootDomain } from "@/lib/test-release";
import {
    TemplateFooter,
    TemplateHeader,
    templateRender,
} from "@saroh/site-blocks/showcase";

/**
 * A gallery template drawn for its sample business (industry templates U14):
 * `/template-renders/<template>/<colourway>/<page path>` — `bakery/crust`
 * for the home page, `gym/acid/timetable` for another. The real header,
 * blocks, theme, fonts and footer a published site gets, from fixtures and
 * with no API (`@saroh/site-blocks/showcase`, `render.ts`), so the gallery's and the
 * picker's 2× captures are the renderer's own output (KTD-6), taken by
 * `e2e/marketing-shots/template-shots.ts`.
 *
 * Only on the renderer's own host, with `TEMPLATE_RENDERS=on`, and never on
 * a production deployment (`lib/template-renders/guard.ts`); otherwise a
 * 404. Never indexed. `_` for the colourway is the template's first.
 * `?look=quiet` (or `folio`, `live`) draws it in that look (DEC-172, U16),
 * for the editor's Look row pictures; anything else is Classic.
 * `?profile=clinic` draws a dressed template (Complete) as that business,
 * in its colours, look and words (layout library U11); an unknown one is
 * the template's first, never an error.
 */

export const metadata: Metadata = {
    title: "Template render",
    robots: { index: false, follow: false },
};

export default async function TemplateRenderPage({
    params,
    searchParams,
}: {
    params: Promise<{ template: string; style: string; path?: string[] }>;
    searchParams: Promise<{
        look?: string | string[];
        profile?: string | string[];
        /** `1`: the chrome as a signed-in member sees it. */
        signed?: string | string[];
    }>;
}) {
    const host = (await headers()).get("host");
    if (
        !templateRendersAllowed({
            host,
            rootDomain: rootDomain(),
            flag: env.TEMPLATE_RENDERS,
            vercelEnv: env.VERCEL_ENV,
        })
    ) {
        notFound();
    }

    const { template, style, path } = await params;
    const query = await searchParams;
    const render = templateRender(
        decodeURIComponent(template),
        style === "_" ? undefined : decodeURIComponent(style),
        `/${(path ?? []).map(decodeURIComponent).join("/")}`,
        fullLookOf(query.look),
        undefined,
        templateProfileOf(query.profile),
    );
    if (!render) notFound();
    // The look asked for, else a profile's own; Classic for the rest.
    const look = render.look ?? undefined;
    const signedIn = query.signed === "1";

    return (
        <div
            className="min-h-screen bg-site-bg text-site-body"
            data-template-render={render.templateId}
            {...lookScope(look)}
        >
            <SiteTheme
                variables={render.styleVariables}
                faces={SITE_FACES}
                look={look}
            />
            <SiteChromeFrame
                account={false}
                header={
                    <TemplateHeader
                        render={render}
                        look={look}
                        signedIn={signedIn}
                    />
                }
                footer={
                    <TemplateFooter
                        render={render}
                        look={look}
                        signedIn={signedIn}
                    />
                }
            >
                <PageSections
                    sections={render.sections}
                    siteName={render.name}
                    bookHref="/book"
                    journal={render.journal}
                    plans={render.plans}
                    packs={render.packs}
                    productGrids={render.productGrids}
                    // Signed in, the sample's member: what a membership
                    // pays for, as the boards draw it.
                    fixtures={
                        signedIn && render.member
                            ? { ...render.fixtures, member: render.member }
                            : render.fixtures
                    }
                    frontDoor={render.frontDoor}
                    reach={render.reach}
                    look={look}
                />
            </SiteChromeFrame>
        </div>
    );
}
