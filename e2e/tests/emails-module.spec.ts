// @covers app:/ app:/open app:/settings/integrations app:/emails api:capabilities api:communications api:admin api:feature-flags
import { expect, test } from "@playwright/test";

import {
    emailsBusiness,
    emailsInMenu,
    rollOutEmails,
} from "../fixtures/emails-area";
import { turnOn } from "../fixtures/global";
import { onPhone } from "../fixtures/roles";

/**
 * Turning Emails on (DEC-303, U8), desk and phone. While the module is off
 * the menu has no "Emails" and Settings › Integrations keeps "Emails to
 * your customers"; once it is rolled out and on, "Emails" sits under
 * Online, the switches leave Integrations for the Emails list, and the
 * area says once that nothing reaches customers until an email service is
 * connected.
 *
 * A business of Asha's own (`emailsBusiness`), so the module it turns on is
 * read by nothing else: no @serial.
 */

const NO_SERVICE =
    /These emails reach your customers once you connect an email service/;

test("Emails off keeps the switches in Integrations; on, it joins the menu under Online and takes them", async ({
    browser,
    page,
}, testInfo) => {
    test.setTimeout(120_000);
    const b = await emailsBusiness(browser, page, testInfo, "em-mod", {
        emails: false,
    });

    // Off: no row in the menu, the block in Integrations.
    expect(await emailsInMenu(page)).toBe(0);
    await page.goto("/settings/integrations");
    const block = page.getByRole("region", {
        name: "Emails to your customers",
    });
    await expect(block).toBeVisible();

    // Rolled out by Sam and turned on by Asha.
    await rollOutEmails(browser, b.id, true, testInfo);
    await turnOn(page, b, "EMAILS");

    await expect.poll(() => emailsInMenu(page)).toBe(1);
    if (!onPhone(page)) {
        await expect(
            page
                .getByRole("navigation", { name: "Primary" })
                .getByText("Online", { exact: true }),
        ).toBeAttached();
    }

    await page.goto("/settings/integrations");
    await expect(
        page.getByRole("heading", { name: "Integrations", level: 1 }),
    ).toBeVisible();
    await expect(block).toHaveCount(0);

    // The switches are in Emails now, and the note is said once.
    await page.goto("/emails");
    await expect(
        page.getByRole("heading", { name: "Emails", level: 1 }),
    ).toBeVisible();
    await expect(
        page.getByRole("switch").filter({ visible: true }).first(),
    ).toBeVisible();
    await expect(
        page.getByText(NO_SERVICE).filter({ visible: true }),
    ).toHaveCount(1);
});
