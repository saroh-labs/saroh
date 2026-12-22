// @covers app:/bookings/batches app:/bookings/batches/settings app:/bookings/reminders app:/bookings/check-in api:batches
import { expect, test } from "@playwright/test";

import { openNorthwindAs } from "../fixtures/roles";

/**
 * Batches (DEC-312, DEC-315), read only on Northwind: nothing is made or
 * switched, so it runs beside every other spec. The three setup pages share
 * one strip; batch settings open on the Recommended picks, which an admin
 * may change and a Member reads with the one-line why.
 */
test.describe("Batches", () => {
    test("the setup pages share one strip: Batches, Reminders, Check-in", async ({
        page,
    }) => {
        await openNorthwindAs(page, "admin");
        for (const path of [
            "/bookings/batches",
            "/bookings/reminders",
            "/bookings/check-in",
        ]) {
            await page.goto(path);
            const strip = page.getByRole("navigation", {
                name: "Bookings setup",
            });
            await expect(strip.getByRole("link")).toHaveText([
                "Batches",
                "Reminders",
                "Check-in",
            ]);
        }
    });

    test("Batches opens, with a way to make one for an admin", async ({
        page,
    }) => {
        await openNorthwindAs(page, "admin");
        await page.goto("/bookings/batches");
        await expect(
            page.getByRole("heading", { name: "Batches", level: 1 }),
        ).toBeVisible();
        // Northwind's classes decide which: the batches with what one is,
        // or, with no class yet, the way to add one first.
        await expect(
            page
                .getByText("A batch is a class at the same time on set days", {
                    exact: false,
                })
                .or(page.getByRole("link", { name: "Add a class" })),
        ).toBeVisible();
    });

    test("batch settings open on the Recommended picks", async ({ page }) => {
        await openNorthwindAs(page, "admin");
        await page.goto("/bookings/batches/settings");
        await expect(
            page.getByRole("switch", { name: /Members can pick their days/ }),
        ).toBeChecked();
        await expect(
            page.getByRole("switch", { name: /You approve each join/ }),
        ).not.toBeChecked();
        // A freed place is emailed and held 12 hours (DEC-315).
        await expect(
            page.getByRole("radio", {
                name: /Email the next person and hold it for 12 hours/,
            }),
        ).toBeChecked();
    });

    test("a Member reads batch settings, and can't change them", async ({
        page,
    }) => {
        await openNorthwindAs(page, "northwindMember");
        await page.goto("/bookings/batches/settings");
        await expect(
            page.getByText("Only the owner and admins change these", {
                exact: false,
            }),
        ).toBeVisible();
        await expect(
            page.getByRole("switch", { name: /Members can pick their days/ }),
        ).toBeDisabled();
        await expect(
            page.getByRole("radio", {
                name: /Add the next person straight away/,
            }),
        ).toBeDisabled();
    });
});
