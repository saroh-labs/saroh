// @covers app:/sites/[siteId]/settings api:sites api:organizations
import { expect, test } from "@playwright/test";

import { rollOut, turnOn } from "../fixtures/global";
import { makeBusiness } from "../fixtures/own-business";
import { business } from "../fixtures/own-data";
import { urls } from "../playwright.config";

/**
 * "Use my own website" (DEC-296 B, DEC-301): in Website › Settings › Web
 * address the row says it is off; Change opens a sheet whose switch, turned
 * on, says what happens before "Turn on". On, the row and the site's status
 * say the Saroh site isn't shown, and its address stops serving it; off
 * again, it is served again.
 *
 * On a business of its own (`makeBusiness`): the setting is business-wide,
 * and Northwind's site is read by every site spec.
 */
test("the owner turns Use my own website on and off, and the site follows", async ({
    browser,
    page,
}, testInfo) => {
    test.setTimeout(180_000);
    const b = await makeBusiness(page, testInfo, "ownweb");
    await rollOut(browser, page, b, testInfo, [
        "MODULE_PAYMENTS",
        "MODULE_WEBSITE",
        // The row shows only with the storefront API (DEC-301).
        "API_STOREFRONT",
    ]);
    await turnOn(page, b, "WEBSITE");
    const api = business(page.request, b.id);
    const site = (
        await api.get<{ id: string; subdomain: string | null }[]>("/sites")
    ).at(0);
    expect(site?.subdomain, "Website made the business's site").toBeTruthy();
    if (!site?.subdomain) return;
    await api.post(`/sites/${site.id}/publish`);
    const renderer = new URL(urls.RENDERER_URL);
    const origin = `${renderer.protocol}//${site.subdomain}.${renderer.host}`;
    const served = () =>
        expect.poll(async () => (await page.request.get(origin)).status(), {
            timeout: 30_000,
        });
    await served().toBe(200);

    await page.goto(`/open/${b.id}`);
    await page.goto(`/sites/${site.id}/settings`);
    const summary = page.getByTestId("own-website-summary");
    await expect(summary).toHaveText(
        "Off. This site shows at your web address.",
    );

    // On: the sheet says what happens before anything is saved.
    await page
        .getByRole("button", {
            name: "Change whether you use your own website",
        })
        .click();
    const sheet = page.getByRole("dialog", { name: "Use my own website" });
    await sheet.getByRole("switch", { name: "Use my own website" }).click();
    await expect(
        sheet.getByText(
            "This Saroh site stops showing at your web address and at your own domain.",
        ),
    ).toBeVisible();
    await sheet.getByRole("button", { name: "Turn on" }).click();
    await expect(sheet).toBeHidden();
    await expect(summary).toHaveText(
        "On. This site isn't shown anywhere. Your own website reads from Saroh.",
    );
    await expect(
        page
            .getByText("Not shown · you use your own website")
            .filter({ visible: true })
            .first(),
    ).toBeVisible();
    await served().toBe(404);

    // Off again: served again, and the status no longer says it isn't.
    // On phone the "on" toast and the fixed bottom nav sit over the row, so
    // wait the toast out and open the sheet from the keyboard. The tap on
    // Turn on leaves the pointer where the toast lands, and a toast under
    // the pointer holds still, so the pointer moves off first.
    await page.mouse.move(0, 0);
    await expect(page.getByText("This site is off.")).toBeHidden({
        timeout: 15_000,
    });
    await page
        .getByRole("button", {
            name: "Change whether you use your own website",
        })
        .press("Enter");
    await sheet.getByRole("switch", { name: "Use my own website" }).click();
    await sheet.getByRole("button", { name: "Save" }).click();
    await expect(sheet).toBeHidden();
    await expect(summary).toHaveText(
        "Off. This site shows at your web address.",
    );
    await expect(
        page.getByText("Not shown · you use your own website"),
    ).toHaveCount(0);
    await served().toBe(200);
});
