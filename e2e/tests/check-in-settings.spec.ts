// @covers app:/bookings/check-in app:/bookings/check-in/members app:/bookings/today api:check-in site:/in pkg:site-blocks
import { expect, test } from "@playwright/test";

import { openNorthwindAs } from "../fixtures/roles";
import { urls } from "../playwright.config";

const renderer = new URL(urls.RENDERER_URL);
const SITE = `${renderer.protocol}//northwind.${renderer.host}`;

/**
 * QR check-in (DEC-312, DEC-313), read only on Northwind: nothing is
 * switched or marked, so it runs beside every other spec. A business that
 * never opened Check-in has the Recommended setup; an admin may change it,
 * a Member reads it with the one-line why; Today opens from Bookings.
 */
test.describe("Check-in", () => {
    test("opens on the recommended setup, which an admin may change", async ({
        page,
    }) => {
        await openNorthwindAs(page, "admin");
        await page.goto("/bookings/check-in");
        await expect(
            page.getByRole("heading", { name: "Check-in", level: 1 }),
        ).toBeVisible();
        await expect(page.getByText("Ways to check in")).toBeVisible();
        await expect(
            page.getByRole("switch", { name: /Desk QR poster/ }),
        ).toBeEnabled();
        await expect(page.getByText("In short")).toBeVisible();
        await page
            .getByRole("button", { name: /A scan also marks the class/ })
            .click();
        await expect(
            page.getByRole("dialog", { name: "A scan also marks the class" }),
        ).toBeVisible();
        await page.keyboard.press("Escape");
        // Each message row opens its choices (VG2-Questions 4 and 5).
        await page
            .getByRole("button", { name: /Email to the member after check-in/ })
            .click();
        const email = page.getByRole("dialog", {
            name: "Email to the member after check-in",
        });
        await expect(
            email.getByText("Only when something is wrong"),
        ).toBeVisible();
        await expect(email.getByText("After every check-in")).toBeVisible();
        await page.keyboard.press("Escape");
        await page
            .getByRole("button", {
                name: /How you hear about an ended membership/,
            })
            .click();
        const notice = page.getByRole("dialog", {
            name: "How you hear about an ended membership",
        });
        await expect(notice.getByText("One email each evening")).toBeVisible();
        await expect(notice.getByText("An email each time")).toBeVisible();
        await page.keyboard.press("Escape");
    });

    test("a Member reads it, and can't change it", async ({ page }) => {
        await openNorthwindAs(page, "northwindMember");
        await page.goto("/bookings/check-in");
        // The owner by name, as the boards say it (FD-VG2-5-Dark).
        await expect(
            page.getByText(
                /Only the owner or an admin can change check-in settings\. Ask \S+ if something should change\./,
            ),
        ).toBeVisible();
        await expect(
            page.getByRole("switch", { name: /Desk QR poster/ }),
        ).toBeDisabled();
    });

    test("what members see draws the poster's preview", async ({ page }) => {
        await openNorthwindAs(page, "admin");
        await page.goto("/bookings/check-in/members");
        await expect(page.getByLabel("Headline")).toHaveValue(
            "Scan to check in",
        );
        await expect(
            page.getByRole("region", { name: "Preview" }),
        ).toBeVisible();
    });

    test("Today opens from Bookings' switch", async ({ page }) => {
        await openNorthwindAs(page, "admin");
        await page.goto("/bookings/today");
        await expect(page.getByRole("link", { name: "Today" })).toHaveAttribute(
            "aria-current",
            "page",
        );
        await expect(page.getByText(/ in · .* still to come/)).toBeVisible();
    });

    test("/in with no poster key asks for the desk's poster, not a new one", async ({
        page,
    }) => {
        await page.goto(`${SITE}/in`);
        await expect(
            page.getByRole("heading", { name: "Scan the poster by the desk" }),
        ).toBeVisible();
        await expect(page.getByText("Old code")).toHaveCount(0);
    });

    test("on a phone, Today has the poster and New booking, and What members see goes back to Check-in", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await openNorthwindAs(page, "admin");
        await page.goto("/bookings/today");
        await expect(
            page.getByRole("link", { name: "Check-in poster" }),
        ).toBeVisible();
        await expect(
            page.getByRole("link", { name: "New booking" }),
        ).toHaveAttribute("href", "/bookings?new=1");
        // Today, Calendar and List stay one tap away, in Bookings' own row
        // (the phone's tab bar has a Calendar of its own).
        await expect(
            page
                .getByRole("navigation", { name: "Bookings" })
                .getByRole("link", { name: "Calendar" }),
        ).toBeVisible();
        await page.goto("/bookings/check-in/members");
        await expect(
            page.getByRole("link", { name: "Check-in" }),
        ).toBeVisible();
        await expect(
            page.getByRole("navigation", { name: "Bookings setup" }),
        ).toBeHidden();
    });
});
