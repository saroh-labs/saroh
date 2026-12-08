// @covers site:/shop site:/checkout api:products api:orders api:payments api:site-accounts api:sites pkg:site-blocks
import { expect, test } from "@playwright/test";

import { pressUntil } from "../fixtures/press";
import { urls } from "../playwright.config";
import { asNewVisitor, signInOnCheckout } from "./site-codes";

/**
 * The bag and checkout on a merchant's site (round-2 G13), against the
 * running stack, on Northwind Supply in Classic (no look).
 *
 * The shop sits behind the `SITE_SHOP` rollout flag (off by default), so
 * this runs only where the stack was prepared for it and says so with
 * `E2E_SITE_SHOP=1`: Northwind's `SITE_SHOP` override on (admin → Flags),
 * its site selling from a storefront with a product in stock, and a
 * Razorpay test connection with its public key id.
 *
 * Classic walks the one checkout every look has (DEC-289, the Classic
 * switch): add to bag on the product's page, the bag drawer, Check out to
 * `/checkout`, pick-up, the email's code inside the page, a phone, and the
 * checkout started with the provider's window asked for. Paying itself
 * needs a Razorpay test-mode payment; the API's `public-checkout.db.spec.ts`
 * covers it against the fake provider. It leaves one unpaid checkout on
 * Northwind, which closes itself after a day.
 */

const renderer = new URL(urls.RENDERER_URL);
const SITE = `${renderer.protocol}//northwind.${renderer.host}`;
const SHOP_READY = process.env.E2E_SITE_SHOP === "1";

test.describe("site shop: bag and checkout", () => {
    test.skip(
        !SHOP_READY,
        "Needs Northwind's shop switched on (E2E_SITE_SHOP=1)",
    );
    test.beforeEach(({ page }) => asNewVisitor(page));

    test("add to bag, check out, sign in inside the page, and start paying", async ({
        page,
    }) => {
        await page.goto(`${SITE}/shop`);
        // Classic draws the shared listing in its own styles (U16): with
        // its sort.
        await expect(
            page.getByRole("combobox", { name: "Sort" }),
        ).toBeVisible();
        await page.locator('a[href^="/shop/"]').first().click();
        await pressUntil(
            page
                .getByRole("button", { name: /Add to bag/ })
                .filter({ visible: true })
                .first(),
            page
                .getByRole("button", { name: "Added · View bag" })
                .filter({ visible: true })
                .first(),
        );

        // The header's bag is the drawer: lines only, then Check out.
        await page
            .getByRole("button", { name: /^Your bag, / })
            .filter({ visible: true })
            .first()
            .click();
        const bag = page.getByRole("dialog");
        await expect(bag.getByRole("radio")).toHaveCount(0);
        const out = bag
            .getByRole("link", { name: /Check out/ })
            .filter({ visible: true })
            .first();
        await expect(out).toHaveAttribute("href", "/checkout");
        await out.click();

        // Checkout asks pick-up or delivery once.
        await expect(page).toHaveURL(/\/checkout$/);
        const ways = page.getByRole("radiogroup", {
            name: "Pick-up or delivery",
        });
        await expect(ways).toHaveCount(1, { timeout: 15_000 });
        await ways.getByRole("radio", { name: /Pick-up/ }).click();

        await signInOnCheckout(page, `shop-${Date.now()}@example.in`);
        // A pick-up asks for a phone to ring (KTD-5); by role, as the
        // label's " *" is drawn, not read.
        await page
            .getByRole("textbox", { name: "Phone", exact: true })
            .fill("98765 43210");

        // The provider's window isn't opened in this run.
        await page.route("https://checkout.razorpay.com/**", (route) =>
            route.abort(),
        );
        const place = page
            .locator("[data-place-order]")
            .filter({ visible: true })
            .first();
        await expect(place).toHaveText(/^Pay /);
        await place.click();
        // The checkout started; the window couldn't open here.
        await expect(
            page.getByText(
                /We couldn't open the payment window|Finish paying in the payment window/,
            ),
        ).toBeVisible({ timeout: 15_000 });
    });
});
