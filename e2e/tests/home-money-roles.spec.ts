// @covers accounts:/login app:/open app:/ api:home
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { openNorthwindAs } from "../fixtures/roles";

/**
 * DEC-310 keeps role-based access as it was: the API decides every figure.
 * A Member of Northwind (no `payment:read`) gets none of the money cards
 * and no amount anywhere on Home, while still seeing Needs you; a Reviewer
 * keeps the Home they had, with no money and no Needs you list. Desk and
 * phone; both layouts are in the page, so the checks read the whole of it.
 * Read only.
 */

/** A currency symbol: any amount Home could draw. */
const AMOUNT = /[₹$€£]/;

const main = (page: Page) => page.locator("main");

test("a Member sees no money card and no amount anywhere on Home", async ({
    page,
}) => {
    await openNorthwindAs(page, "northwindMember");
    await page.goto("/");
    const layout = page.locator("[data-home-layout]").filter({ visible: true });
    await expect(
        layout.getByRole("region", { name: "Needs you" }),
    ).toBeVisible();
    await expect(page.locator("[data-home-card]")).toHaveCount(0);
    await expect(main(page)).not.toContainText(AMOUNT);
});

test("a Reviewer's Home is unchanged: no money, no Needs you", async ({
    page,
}) => {
    await openNorthwindAs(page, "reviewer");
    await expect(page).toHaveURL(/\/$/);
    // Their Home has drawn: the pages sent to them for review.
    await expect(
        page.getByRole("region", { name: "Sent to you for review" }),
    ).toBeVisible();
    await expect(page.locator("[data-home-card]")).toHaveCount(0);
    await expect(page.locator("[data-ranked-needs]")).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Needs you" })).toHaveCount(
        0,
    );
    await expect(main(page)).not.toContainText(AMOUNT);
});
