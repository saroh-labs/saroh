import type * as Templates from "@saroh/templates";

/**
 * `@saroh/templates` with every template offered to new sites, for tests of
 * the gallery's mechanics on the templates DEC-295 hides (kept, never
 * removed; the owner will bring them back). The real rule, Complete only, is
 * pinned in `app/(site)/templates/page.test.tsx`. Use it as
 * `vi.mock("@saroh/templates", async (load) => (await import("@/lib/every-template.fixture")).everyTemplateOffered(load))`.
 */
export async function everyTemplateOffered(
    load: () => Promise<typeof Templates>,
): Promise<typeof Templates> {
    const mod = await load();
    return {
        ...mod,
        isOfferedForNewSites: () => true,
        templatesForNewSites: mod.listTemplates,
    };
}
