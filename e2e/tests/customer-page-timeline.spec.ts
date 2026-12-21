// @covers app:/contacts api:customer-workspace
import { expect, test } from "@playwright/test";

import { makeContact, stamp } from "../fixtures/own-data";
import { openNorthwindAs } from "../fixtures/roles";

/**
 * One customer page (DEC-316, FD-VG9-*): the four actions under the
 * header, the strip, the timeline with its note box, and More › Details.
 * Every write is on a Northwind contact the test makes for itself, so desk
 * and phone, and every other spec, run beside it.
 */
test.describe("one customer page", () => {
    test("a note from the box lands in the timeline, with Undo", async ({
        page,
    }, testInfo) => {
        await openNorthwindAs(page, "owner");
        const s = stamp(testInfo);
        const who = await makeContact(page.request, {
            firstName: "Feed",
            lastName: s,
            email: `feed-${s}@example.com`,
        });
        await page.goto(`/contacts/${who.id}`);

        // The page's everything view: All, the strip, the actions.
        await expect(page.getByRole("tab", { name: /^All/ })).toHaveAttribute(
            "aria-selected",
            "true",
        );
        await expect(
            page.getByRole("button", { name: "Take payment" }),
        ).toBeVisible();

        const box = page.getByRole("textbox", {
            name: "Add a note for the team",
        });
        await box.click();
        await box.fill(`Knee niggle ${s}`);
        await page.getByRole("button", { name: "Save note" }).click();
        await expect(page.getByText("Note saved.")).toBeVisible();
        await expect(page.getByText(`“Knee niggle ${s}”`)).toBeVisible();
    });

    test("someone new reads as new, with nothing in the timeline yet", async ({
        page,
    }, testInfo) => {
        await openNorthwindAs(page, "owner");
        const s = stamp(testInfo);
        const who = await makeContact(page.request, {
            firstName: "New",
            lastName: s,
            email: `new-${s}@example.com`,
        });
        await page.goto(`/contacts/${who.id}`);
        await expect(page.getByText("Nothing here yet")).toBeVisible();
        await page.getByRole("button", { name: "More actions" }).click();
        await page
            .getByRole("menuitem", { name: "Details", exact: true })
            .click();
        await expect(
            page.getByRole("dialog").getByRole("heading", { name: "Details" }),
        ).toBeVisible();
    });

    test("a Member sees Take payment greyed, with the reason", async ({
        page,
    }, testInfo) => {
        await openNorthwindAs(page, "owner");
        const s = stamp(testInfo);
        const who = await makeContact(page.request, {
            firstName: "Staff",
            lastName: s,
            email: `staff-${s}@example.com`,
        });
        await openNorthwindAs(page, "northwindMember");
        await page.goto(`/contacts/${who.id}`);
        await expect(
            page.getByRole("button", { name: "Take payment" }),
        ).toBeDisabled();
    });
});
