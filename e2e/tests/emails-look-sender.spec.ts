// @covers app:/emails/look app:/emails/sender app:/open api:communications api:capabilities api:admin pkg:email-blocks
import { expect, test } from "@playwright/test";

import { emailsBusiness } from "../fixtures/emails-area";
import { business, stamp } from "../fixtures/own-data";
import { pressUntil } from "../fixtures/press";

/**
 * Emails › Look and colours, and From and replies (U11), desk and phone.
 * A colour is picked, saved, and after a reload the preview's email
 * carries it and the contrast line says how its words read. A from-name is
 * saved and read back; cleared, it is the default again.
 *
 * A business of Asha's own: its look and sender are read by nothing else.
 */

/** The swatches Look offers (`lib/emails/look-form.ts`), by name. */
const SWATCHES = [
    { hex: "#28497A", name: "Navy" },
    { hex: "#5B3E8C", name: "Plum" },
];

interface LookState {
    default: { colour: string };
    published: { colour: string } | null;
}

test("Look: a picked colour saves, and after a reload the preview wears it", async ({
    browser,
    page,
}, testInfo) => {
    test.setTimeout(120_000);
    const b = await emailsBusiness(browser, page, testInfo, "em-look");
    const api = business(page.request, b.id);
    const before = await api.get<LookState>("/customer-emails/look");
    const pick =
        SWATCHES.find((s) => s.hex !== before.default.colour.toUpperCase()) ??
        SWATCHES[0];

    await page.goto("/emails/look");
    const swatch = page.getByRole("radio", { name: pick.name, exact: true });
    const bar = page.getByRole("region", { name: "Unsaved changes" });
    await pressUntil(swatch, bar);
    await expect(swatch).toHaveAttribute("aria-checked", "true");
    await bar.getByRole("button", { name: "Save" }).click();
    await expect(bar).toHaveCount(0);
    await expect
        .poll(async () =>
            (
                await api.get<LookState>("/customer-emails/look")
            ).published?.colour.toUpperCase(),
        )
        .toBe(pick.hex);

    await page.reload();
    await expect(swatch).toHaveAttribute("aria-checked", "true");
    await expect(
        page.getByText(/words on it read clearly|hard to read/i),
    ).toBeVisible();
    const preview = page
        .getByRole("region", { name: "Preview" })
        .frameLocator("iframe");
    await expect
        .poll(async () =>
            (await preview.locator("body").innerHTML()).toUpperCase(),
        )
        .toContain(pick.hex);
});

test("From and replies: a from-name saves and reads back; cleared, it is the default", async ({
    browser,
    page,
}, testInfo) => {
    test.setTimeout(120_000);
    await emailsBusiness(browser, page, testInfo, "em-from");
    const name = `Front desk ${stamp(testInfo)}`.slice(0, 80);

    await page.goto("/emails/sender");
    const from = page.getByLabel("From name", { exact: true });
    const save = page.getByRole("button", { name: "Save", exact: true });
    await expect(page.getByText(/^Default: Own /)).toBeVisible();
    await expect(async () => {
        await from.fill(name, { timeout: 5_000 });
        await expect(save).toBeEnabled({ timeout: 2_000 });
    }).toPass({ timeout: 20_000 });
    await save.click();
    await expect(
        page.getByText("Saved. Your next emails use it.").first(),
    ).toBeVisible();

    await page.reload();
    await expect(from).toHaveValue(name);

    await expect(async () => {
        await from.fill("", { timeout: 5_000 });
        await expect(save).toBeEnabled({ timeout: 2_000 });
    }).toPass({ timeout: 20_000 });
    await save.click();
    await expect(
        page.getByText("Saved. Your next emails use it.").first(),
    ).toBeVisible();

    await page.reload();
    await expect(from).toHaveValue("");
    await expect(page.getByText(/^Default: Own /)).toBeVisible();
});
