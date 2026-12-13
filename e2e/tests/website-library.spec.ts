// @covers web:/website-library web:/library-preview/[type]
import { expect, test } from "@playwright/test";

import { expectNothingHiddenSideways } from "../fixtures/hidden-sideways";
import { urls } from "../playwright.config";

/**
 * The website library on saroh.in (DEC-228, plan 2026-11-18-001 U11): what
 * only a running site shows.
 *
 * - every block's name is in the page's HTML before any script runs, and
 *   Subscribe is tagged Coming with no form;
 * - a block's layouts lead with the recommended one, tagged Recommended,
 *   and every layout the registry has is offered (plan 2026-12-05-001 U13);
 * - a toolbar choice changes the address and the previews, and a reload
 *   keeps it;
 * - a preview draws its block in the frame, and its own page carries no
 *   Saroh tokens, fonts or tags and says noindex;
 * - nothing hides sideways.
 *
 * Read-only. The page is behind `NEXT_PUBLIC_WEBSITE_LIBRARY` (on in CI and
 * `pnpm prepush --e2e`): the spec skips when it isn't there.
 */

const WEB = urls.WEB_URL;

test.beforeEach(async ({ request }) => {
    const res = await request.get(`${WEB}/website-library`);
    test.skip(res.status() !== 200, "the website library is switched off");
});

test("every block is in the page's HTML, and Subscribe is Coming", async ({
    request,
}) => {
    const html = await (await request.get(`${WEB}/website-library`)).text();
    for (const name of [
        "Top of the page",
        "Services",
        "Timetable",
        "Visit us",
        "Plans",
        "Highlights",
        "Subscribe",
    ]) {
        expect(html).toContain(`>${name}</h4>`);
    }
    expect(html).toContain("Coming");
});

test("a block's layouts lead with the recommended one, and new layouts preview", async ({
    page,
}) => {
    await page.goto(`${WEB}/website-library`);
    const card = page.locator('article[data-block="hero"]');
    const layouts = card.getByRole("radiogroup", { name: "Layouts" });
    const first = layouts.getByRole("radio").first();
    await expect(first).toHaveText(/^Split\s*Recommended$/);
    await expect(first).toHaveAttribute("aria-checked", "true");
    // Every hero layout the registry has, the newest included.
    for (const name of [
        "Centered",
        "Full-bleed photo",
        "No hero",
        "Answer panel",
        "Shelf",
    ]) {
        await expect(layouts.getByRole("radio", { name })).toBeVisible();
    }
    await layouts.getByRole("radio", { name: "Shelf" }).click();
    const hero = page.getByTitle(/^Top of the page, /);
    await expect(hero).toHaveAttribute("src", /variant=shelf/);
    await hero.scrollIntoViewIfNeeded();
    await expect(
        page
            .frameLocator('iframe[title^="Top of the page, "]')
            .locator("[data-library-preview] :not(style)")
            .first(),
    ).toBeVisible();
    await expect(card.getByText("Preview could not load")).toHaveCount(0);
});

test("a toolbar choice moves the previews and the address, and a reload keeps it", async ({
    page,
}) => {
    await page.goto(`${WEB}/website-library`);
    const hero = page.getByTitle(/^Top of the page, /);
    // The recommended layout leads (KTD-3).
    await expect(hero).toHaveAttribute("src", /variant=split/);
    // Quiet is the one look offered (DEC-295), so the choice is a
    // component style: Cards, under Component styles.
    await page.getByRole("button", { name: "Component styles" }).click();
    await page
        .getByRole("radiogroup", { name: "Cards" })
        .getByRole("radio", { name: "Flat" })
        .click();
    await expect(hero).toHaveAttribute("src", /cards=flat/);
    await expect(page).toHaveURL(/cards=flat/);
    await page.reload();
    await expect(page.getByTitle(/^Top of the page, /)).toHaveAttribute(
        "src",
        /cards=flat/,
    );
    // The preview drew: its frame is measured, with no failure note.
    await page.getByTitle(/^Top of the page, /).scrollIntoViewIfNeeded();
    const frame = page.frameLocator('iframe[title^="Top of the page, "]');
    await expect(
        // SiteTheme's <style> comes first, and is never shown.
        frame.locator("[data-library-preview] :not(style)").first(),
    ).toBeVisible();
    await expect(page.getByText("Preview could not load")).toHaveCount(0);
});

test("a preview is a merchant's bare page, kept out of search", async ({
    request,
}) => {
    const res = await request.get(
        `${WEB}/library-preview/servicesList?look=folio&palette=tide`,
    );
    expect(res.status()).toBe(200);
    expect(res.headers()["x-robots-tag"]).toContain("noindex");
    const html = await res.text();
    expect(html).toContain('name="robots" content="noindex, nofollow"');
    expect(html).toContain("data-library-preview");
    expect(html).not.toMatch(/googletagmanager|connect\.facebook\.net/);
    expect(html).not.toContain("Skip to content");
});

for (const width of [320, 390, 1440]) {
    test(`nothing hides sideways at ${width}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`${WEB}/website-library`);
        await expectNothingHiddenSideways(page);
    });
}
