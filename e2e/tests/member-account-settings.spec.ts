// @covers app:/sites/[siteId]/member-account api:member-account
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { northwind } from "../fixtures/own-data";
import { openNorthwindAs } from "../fixtures/roles";

/**
 * Website › Member account (DEC-312, DEC-316), read only on Northwind:
 * nothing is switched, so it runs beside every other spec. A business that
 * never opened it has everything on (Recommended); an admin may change it,
 * a Member reads it with the one-line why. Desk shows the preview beside
 * the switches; a phone has Settings and Preview tabs.
 */
async function openMemberAccount(page: Page) {
    // One setting for the business, under any of its sites (DEC-316).
    const site = (
        await northwind(page.request).get<{ id: string }[]>("/sites")
    ).at(0);
    expect(site, "Northwind has a site").toBeDefined();
    await page.goto(`/sites/${site?.id}/member-account`);
    await expect(page).toHaveURL(/\/sites\/[^/]+\/member-account/);
}

test.describe("Member account", () => {
    test("everything on, Bookings always, notes never, with a preview", async ({
        page,
    }) => {
        await openNorthwindAs(page, "admin");
        await openMemberAccount(page);
        for (const name of [
            /Membership and days left/,
            /Visits/,
            /Class pack balance/,
            /Invoices and payments/,
            /Pay what's due online/,
        ]) {
            const row = page.getByRole("switch", { name });
            await expect(row).toBeChecked();
            await expect(row).toBeEnabled();
        }
        await expect(page.getByText("Always on")).toBeVisible();
        await expect(page.getByText("Never shown").first()).toBeVisible();
        // Beside the switches on a desk; behind its own tab on a phone.
        if (!test.info().project.name.startsWith("phone")) {
            await expect(
                page.getByRole("region", { name: "Preview" }),
            ).toBeVisible();
        }
    });

    test("phone: Settings and Preview tabs", async ({ page }) => {
        test.skip(
            !test.info().project.name.startsWith("phone"),
            "the tabs are a phone's",
        );
        await openNorthwindAs(page, "admin");
        await openMemberAccount(page);
        await page.getByRole("radio", { name: "Preview" }).click();
        await expect(
            page.getByRole("region", { name: "Preview" }),
        ).toBeVisible();
        await expect(page.getByText("Hi Kabir")).toBeVisible();
    });

    test("a Member reads it, and can't change it", async ({ page }) => {
        await openNorthwindAs(page, "northwindMember");
        await openMemberAccount(page);
        await expect(
            page.getByText("Only the owner and admins change these", {
                exact: false,
            }),
        ).toBeVisible();
        await expect(
            page.getByRole("switch", { name: /Visits/ }),
        ).toBeDisabled();
    });
});
