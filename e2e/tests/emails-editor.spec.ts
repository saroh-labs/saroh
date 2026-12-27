// @covers app:/emails app:/emails/edit/[key] app:/open api:communications api:capabilities api:admin pkg:email-blocks
import { expect, test } from "@playwright/test";

import {
    canvas,
    emailRow,
    emailsBusiness,
    listRow,
    wordsField,
} from "../fixtures/emails-area";
import { stamp } from "../fixtures/own-data";
import { pressUntil } from "../fixtures/press";
import { onPhone } from "../fixtures/roles";

/**
 * The email editor (U12, U13), desk and phone: the invoice email's first
 * block is picked by a click inside the email's sandboxed frame, its words
 * changed, Publish · 1 publishes them, and after a reload the list reads
 * the wording as the business's. "Go back to Saroh's wording" puts Saroh's
 * back.
 *
 * A business of Asha's own: its invoice email is read by nothing else.
 * Send test is never pressed (no email service on the stack).
 */

test("words changed in the canvas publish, read as edited, and go back to Saroh's", async ({
    browser,
    page,
}, testInfo) => {
    test.setTimeout(150_000);
    const b = await emailsBusiness(browser, page, testInfo, "em-edit");
    const invoices = await emailRow(page, b.id, "INVOICE");
    expect(invoices.wording).toBe("saroh");
    const added = ` Thanks ${stamp(testInfo)}`;

    await page.goto("/emails/edit/INVOICE");
    const intro = canvas(page).locator('[data-block="intro"]');
    await expect(intro).toContainText("Hi ");
    // The frame's click listener is attached on load, after hydration.
    await pressUntil(intro, wordsField(page));

    const words = wordsField(page);
    await expect(words).toHaveAttribute("contenteditable", "true");
    await words.click();
    await page.keyboard.press("End");
    await page.keyboard.type(added);
    await expect(intro).toContainText(added.trim());

    const publish = page.getByRole("button", { name: "Publish 1 change" });
    await expect(publish).toBeVisible();
    await expect(publish).toHaveText("Publish · 1");
    if (onPhone(page)) {
        // The inspector's sheet sits over the email; Done closes it.
        await page.getByRole("button", { name: "Done" }).click();
    }
    await publish.click();
    await expect(
        page.getByRole("button", { name: "Publish: nothing changed" }),
    ).toBeVisible();
    await expect
        .poll(async () => (await emailRow(page, b.id, "INVOICE")).wording)
        .toBe("edited");

    // After a reload: the editor keeps the words, the list says they're yours.
    await page.reload();
    await expect(canvas(page).locator('[data-block="intro"]')).toContainText(
        added.trim(),
    );
    await page.goto("/emails");
    const row = listRow(page, invoices.label);
    await expect(row).toContainText(onPhone(page) ? "Your wording" : "Edited");

    // Go back to Saroh's wording: the row's ⋯ at the desk, the email's own
    // screen on a phone.
    if (onPhone(page)) {
        await page.goto("/emails/INVOICE");
        await page
            .getByRole("button", { name: "Go back to Saroh's wording" })
            .click();
    } else {
        await pressUntil(
            row.getByRole("button", { name: `More for ${invoices.label}` }),
            page.getByRole("menuitem", { name: "Go back to Saroh's wording" }),
        );
        await page
            .getByRole("menuitem", { name: "Go back to Saroh's wording" })
            .click();
    }
    const confirm = page.getByRole("alertdialog").or(page.getByRole("dialog"));
    await confirm
        .getByRole("button", { name: "Go back to Saroh's wording" })
        .click();
    await expect
        .poll(async () => (await emailRow(page, b.id, "INVOICE")).wording)
        .toBe("saroh");

    await page.goto("/emails");
    if (onPhone(page)) {
        await expect(listRow(page, invoices.label)).not.toContainText(
            "Your wording",
        );
    } else {
        await expect(listRow(page, invoices.label)).toContainText("Saroh's");
    }
    await page.goto("/emails/edit/INVOICE");
    await expect(
        canvas(page).locator('[data-block="intro"]'),
    ).not.toContainText(added.trim());
});
