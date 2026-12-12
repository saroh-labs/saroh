// @covers app:/sites api:sites site:/
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

import {
    brandTab,
    lookGallery,
    openDeskBrand,
    openFromPill,
} from "../fixtures/phone-editor";
import { useSession } from "../fixtures/sessions";
import { setNorthwindLook } from "../fixtures/site-look";
import { NORTHWIND_ORG, urls } from "../playwright.config";

/**
 * The Look row in Website › Style (DEC-172, plan U16, #1109).
 *
 * The Northwind owner, with `SITE_LOOKS` on for Northwind alone (set and
 * put back by `fixtures/site-look.ts`), picks Quiet in the editor's Brand
 * panel: the canvas draws Quiet at once, the draft saves it, and
 * publishing puts it on the live site. Only Quiet is offered (DEC-295):
 * Folio and Live are not in the row, and Classic stays only while it is
 * the site's own, so once Quiet is live it is gone. A look's Preview
 * (DEC-177) draws its showcase template (DEC-182) and closes back to the
 * look as it was.
 *
 * @serial: it changes and publishes Northwind's site style.
 */

const renderer = new URL(urls.RENDERER_URL);
const SITE = `${renderer.protocol}//northwind.${renderer.host}`;

interface SiteView {
    style: { look?: string };
    liveLook?: string | null;
}

/**
 * Website › Style: the rail's Brand tab on a desk, its pill on a phone,
 * there on its Look tab unless `look` is false (no looks, no Look tab).
 */
async function openBrand(page: Page, phone: boolean, look = true) {
    if (phone) {
        // The pill's Brand, in its sheet (DEC-185): it opens on Colours
        // (U24b), so the looks are its Look tab.
        if (look) await brandTab(page, "Look");
        else await openFromPill(page, "Brand");
        return;
    }
    await openDeskBrand(page);
}

/** The look in force, as the Brand tab's Look card says it (DEC-184). */
const lookCard = (page: Page) => page.locator("[data-look-current]");

/** The looks' gallery behind the card's Change, opened if it isn't. */
async function gallery(page: Page) {
    const looks = await lookGallery(
        page,
        (page.viewportSize()?.width ?? 1440) < 760,
    );
    await expect(looks).toBeVisible();
    return looks;
}

/**
 * Whether the canvas draws the page in `look` (`data-site-look` on the
 * preview's root). On a phone the page is in the device frame's own
 * document, so every frame is asked.
 */
async function canvasLook(page: Page): Promise<string | null> {
    for (const frame of page.frames()) {
        const look = await frame
            .locator("[data-site-look]")
            .first()
            .getAttribute("data-site-look", { timeout: 1_000 })
            .catch(() => null);
        if (look) return look;
    }
    return null;
}

test.describe("the Look row", { tag: "@serial" }, () => {
    test("picks Quiet and publishes it; Classic leaves the row once Quiet is live (DEC-295)", async ({
        browser,
        page,
    }, testInfo) => {
        test.setTimeout(180_000);
        const phone = testInfo.project.name.startsWith("phone");
        // Northwind starts Classic with the flag on, whatever it was.
        const look = await setNorthwindLook(browser, null, testInfo);
        try {
            await useSession(page, "owner");
            await page.goto(`${urls.APP_URL}/open/${NORTHWIND_ORG}`);
            await page.goto(`${urls.APP_URL}/sites/${look.siteId}`);
            await openBrand(page, phone);

            await expect(lookCard(page)).toHaveAttribute(
                "data-look-current",
                "classic",
            );
            const choice = async (id: string) =>
                (await gallery(page)).locator(`[data-look-choice="${id}"]`);
            // Classic (the site's own) and Quiet in the gallery, Classic
            // chosen; Folio and Live hidden, never offered (DEC-295).
            for (const id of ["classic", "quiet"]) {
                await expect(await choice(id)).toBeVisible();
            }
            for (const id of ["folio", "live"]) {
                await expect(await choice(id)).toHaveCount(0);
            }
            await expect(await choice("classic")).toHaveAttribute(
                "aria-checked",
                "true",
            );

            // Quiet: drawn on the canvas at once, saved to the draft.
            await (await choice("quiet")).click();
            // Every other control stays: below the looks on a desk; in
            // the Fonts tab on a phone (U24b).
            if (phone) await brandTab(page, "Fonts");
            await expect(page.locator("[data-typeface-current]")).toBeVisible();
            if (phone) await brandTab(page, "Look");
            await expect(lookCard(page)).toHaveAttribute(
                "data-look-current",
                "quiet",
            );
            await expect.poll(() => canvasLook(page)).toBe("quiet");
            await expect
                .poll(
                    async () =>
                        (
                            await look.owner.get<SiteView>(
                                `/sites/${look.siteId}`,
                            )
                        ).style.look,
                    { timeout: 15_000 },
                )
                .toBe("quiet");

            // Publish makes the live site Quiet.
            await look.publish();
            await expect
                .poll(
                    async () => {
                        const res = await page.request.get(`${SITE}/`);
                        return (await res.text()).includes(
                            'data-site-look="quiet"',
                        );
                    },
                    { timeout: 30_000 },
                )
                .toBe(true);
            expect(
                (await look.owner.get<SiteView>(`/sites/${look.siteId}`))
                    .liveLook,
            ).toBe("quiet");

            // Quiet is the site's own now; Classic, hidden, is no longer
            // offered (DEC-295), nor are Folio and Live.
            await page.reload();
            await openBrand(page, phone);
            await expect(await choice("quiet")).toHaveAttribute(
                "aria-checked",
                "true",
            );
            for (const id of ["classic", "folio", "live"]) {
                await expect(await choice(id)).toHaveCount(0);
            }
        } finally {
            // Northwind's style and its flag override as they were, and
            // the live site republished from them.
            await look.restore();
        }
    });

    test("previews Quiet and closes, the site still Classic (DEC-177)", async ({
        browser,
        page,
    }, testInfo) => {
        test.setTimeout(120_000);
        const phone = testInfo.project.name.startsWith("phone");
        const look = await setNorthwindLook(browser, null, testInfo);
        try {
            await useSession(page, "owner");
            await page.goto(`${urls.APP_URL}/open/${NORTHWIND_ORG}`);
            await page.goto(`${urls.APP_URL}/sites/${look.siteId}`);
            await openBrand(page, phone);

            const open = (await gallery(page)).getByRole("button", {
                name: "Preview Quiet",
            });
            await open.click();

            // A large dialog on a desk, a full-height sheet on a phone:
            // Quiet's showcase template, its name and what it suits.
            const preview = page.getByRole("dialog", { name: "Quiet" });
            await expect(preview).toBeVisible();
            await expect(
                preview.getByText(/Suits salons, clinics/),
            ).toBeVisible();
            const drawn = preview.locator('[data-look-preview="quiet"]');
            await expect(drawn).toBeVisible({ timeout: 15_000 });
            // The desk and phone switch keeps working.
            await preview.getByRole("radio", { name: "Phone" }).click();
            await expect(
                drawn.locator("iframe[data-device-frame]"),
            ).toBeVisible();
            await preview.getByRole("radio", { name: "Desk" }).click();
            await expect(
                drawn.locator("iframe[data-device-frame]"),
            ).toHaveCount(0);

            await preview.getByRole("button", { name: "Close" }).last().click();
            await expect(preview).toHaveCount(0);
            // Back on the look's own Preview that opened it (U24b).
            await expect(open).toBeFocused();

            // Nothing chosen and nothing saved: still Classic.
            await expect(lookCard(page)).toHaveAttribute(
                "data-look-current",
                "classic",
            );
            await expect.poll(() => canvasLook(page)).toBeNull();
            expect(
                (await look.owner.get<SiteView>(`/sites/${look.siteId}`)).style
                    .look ?? null,
            ).toBeNull();
        } finally {
            await look.restore();
        }
    });

    test("with the flag off, a Classic site has no Look row", async ({
        browser,
        page,
    }, testInfo) => {
        const phone = testInfo.project.name.startsWith("phone");
        const look = await setNorthwindLook(browser, null, testInfo);
        try {
            await look.flag(false);
            await useSession(page, "owner");
            await page.goto(`${urls.APP_URL}/open/${NORTHWIND_ORG}`);
            await page.goto(`${urls.APP_URL}/sites/${look.siteId}`);
            await openBrand(page, phone, false);
            // A phone's sheet opens on Colours (U24b): the faces are the
            // Fonts tab.
            if (phone) await brandTab(page, "Fonts");
            await expect(page.locator("[data-typeface-current]")).toBeVisible();
            await expect(lookCard(page)).toHaveCount(0);
        } finally {
            await look.restore();
        }
    });
});
