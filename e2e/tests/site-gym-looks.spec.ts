// @covers site:/ api:sites pkg:site-blocks pkg:templates
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { setNorthwindLook } from "../fixtures/site-look";
import { urls } from "../playwright.config";

/**
 * The five gym looks (DEC-317) on Northwind's live site, desk and phone
 * (the `desk-serial` and `phone-serial` projects). For each look the home
 * page:
 *
 * - wears the look: its root is marked with the frame its blocks are drawn
 *   in and the look itself (`data-site-dress`), and its first heading is
 *   set in the look's display face, its weight and (Ironworks, Ring) its
 *   narrowed width;
 * - answers the pointer: a filled button changes under it, and nothing on
 *   the page moves sideways;
 * - under `prefers-reduced-motion: reduce`, moves nothing: the heading has
 *   no entrance animation and its words are on screen at once.
 *
 * @serial: it changes and publishes Northwind's site style.
 */

const renderer = new URL(urls.RENDERER_URL);
const SITE = `${renderer.protocol}//northwind.${renderer.host}`;

const LOOKS = [
    { id: "ironworks", frame: "live", weight: "900", stretch: "62%" },
    { id: "ring", frame: "live", weight: "800", stretch: "75%" },
    { id: "flow", frame: "quiet", weight: "300", stretch: null },
    { id: "pulse", frame: "live", weight: "800", stretch: null },
    { id: "club", frame: "folio", weight: "400", stretch: null },
] as const;

function sideways(page: Page): Promise<number> {
    return page.evaluate(
        () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
    );
}

/** The first visible heading's type, as the browser sets it. */
function headingType(page: Page) {
    return page.evaluate(() => {
        const h = Array.from(
            document.querySelectorAll<HTMLElement>("[data-site-section] h1"),
        ).find((el) => !el.classList.contains("sr-only"));
        if (!h) return null;
        const cs = getComputedStyle(h);
        return {
            weight: cs.fontWeight,
            stretch: cs.fontStretch,
            animation: cs.animationName,
        };
    });
}

test.describe("the gym looks on a live site", { tag: "@serial" }, () => {
    for (const look of LOOKS) {
        test(`${look.id}: the home page wears it, answers the pointer and holds still on request`, async ({
            browser,
            page,
        }, testInfo) => {
            test.setTimeout(180_000);
            const phone = testInfo.project.name.startsWith("phone");
            const set = await setNorthwindLook(browser, look.id, testInfo);
            try {
                await set.publish();
                await page.goto(`${SITE}/?v=${Date.now()}`);
                const root = page.locator(`[data-site-dress="${look.id}"]`);
                await expect(root).toHaveCount(1, { timeout: 15_000 });
                await expect(root).toHaveAttribute(
                    "data-site-look",
                    look.frame,
                );

                const type = await headingType(page);
                expect(type?.weight).toBe(look.weight);
                if (look.stretch) expect(type?.stretch).toBe(look.stretch);
                expect(await sideways(page)).toBeLessThanOrEqual(0);

                // A filled button answers the pointer (desk only: a phone
                // has no hover).
                if (!phone) {
                    const button = page
                        .locator("[data-site-section] a.bg-site-accent")
                        .filter({ visible: true })
                        .first();
                    if ((await button.count()) > 0) {
                        const before = await button.evaluate(
                            (el) =>
                                `${getComputedStyle(el).backgroundColor} ${getComputedStyle(el).transform}`,
                        );
                        await button.hover();
                        await expect
                            .poll(() =>
                                button.evaluate(
                                    (el) =>
                                        `${getComputedStyle(el).backgroundColor} ${getComputedStyle(el).transform}`,
                                ),
                            )
                            .not.toBe(before);
                    }
                }

                // Reduced motion: no entrance, the words there at once.
                await page.emulateMedia({ reducedMotion: "reduce" });
                await page.reload();
                await expect(root).toHaveCount(1);
                const still = await headingType(page);
                expect(still?.animation).toBe("none");
                await expect(
                    page.locator("[data-site-section] h1").first(),
                ).toBeVisible();
            } finally {
                await set.restore();
            }
        });
    }
});
