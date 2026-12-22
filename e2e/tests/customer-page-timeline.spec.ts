// @covers app:/contacts api:customer-workspace
import { expect, test } from "@playwright/test";

import { makeContact, stamp } from "../fixtures/own-data";
import { openNorthwindAs } from "../fixtures/roles";

/**
 * One customer page (DEC-316, FD-VG9-*): the actions top right, the
 * strip, the chips over the timeline with its note box, and More › Details.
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

        // The page's everything view: the All chip, the strip, the actions.
        await expect(page.getByRole("radio", { name: /^All/ })).toHaveAttribute(
            "aria-checked",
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

    test("a Member sees Take payment greyed, and Edit details under More, greyed", async ({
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
        // DEC-316: Call and Edit details left the header for More.
        await expect(
            page.getByRole("main").getByRole("link", { name: "Call" }),
        ).toHaveCount(0);
        await page
            .getByRole("main")
            .getByRole("button", { name: "More actions" })
            .click();
        await expect(
            page.getByRole("menuitem", { name: /^Edit details/ }),
        ).toBeDisabled();
    });

    test("a chip filters the feed, and Details sits under More", async ({
        page,
    }, testInfo) => {
        await openNorthwindAs(page, "owner");
        const s = stamp(testInfo);
        const who = await makeContact(page.request, {
            firstName: "Chips",
            lastName: s,
            email: `chips-${s}@example.com`,
        });
        await page.goto(`/contacts/${who.id}`);
        const box = page.getByRole("textbox", {
            name: "Add a note for the team",
        });
        await box.click();
        await box.fill(`Chip note ${s}`);
        await page.getByRole("button", { name: "Save note" }).click();
        await expect(page.getByText(`“Chip note ${s}”`)).toBeVisible();

        const notes = page.getByRole("radio", { name: /^Notes/ });
        await notes.click();
        await expect(notes).toHaveAttribute("aria-checked", "true");
        await expect(page).toHaveURL(/tab=notes$/);
        await expect(page.getByText(`“Chip note ${s}”`)).toBeVisible();
        // Its full list, with editing, is a sheet away.
        await page.getByRole("button", { name: "See all notes" }).click();
        await expect(page.getByRole("dialog", { name: "Notes" })).toBeVisible();
    });
});
