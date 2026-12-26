// @covers app:/bookings/reminders api:bookings
import { expect, test } from "@playwright/test";

import { rollOutFlags, turnOn } from "../fixtures/global";
import { expectNothingHiddenSideways } from "../fixtures/hidden-sideways";
import { makeBusiness } from "../fixtures/own-business";

/**
 * Bookings › Reminders (DEC-312, DEC-314, board FD-VG3-3): a gym's owner
 * opens the page, sees our picks chosen and tagged Recommended, changes
 * what a reminder shows, and the change holds after a reload. Runs on
 * desk and phone; the business is the test's own (a fresh gym), so it
 * runs beside everything else.
 */

test("an owner changes what a reminder shows, and it holds", async ({
    page,
    browser,
}, testInfo) => {
    test.setTimeout(90_000);
    const gym = await makeBusiness(page, testInfo, "remind");
    // Bookings is rolled out business by business, as Sam does it.
    await rollOutFlags(browser, gym, testInfo, [
        "MODULE_CRM",
        "MODULE_APPOINTMENTS",
    ]);
    await turnOn(page, gym, "CRM");
    await turnOn(page, gym, "APPOINTMENTS", { trade: "GYM" });
    await page.goto(`/open/${gym.id}`);
    await page.goto("/bookings/reminders");

    await expect(
        page.getByRole("heading", { name: "Reminders", level: 1 }),
    ).toBeVisible();
    await expect(
        page.getByText("Open straight from the reminder"),
    ).toBeVisible();
    await expect(page.getByText("Recommended").first()).toBeVisible();
    // A gym's setup turned both reminders on (DEC-311).
    await expect(page.getByText(/Reminder a day before: on/)).toBeVisible();

    const coach = page.getByRole("switch", { name: /The coach's name/ });
    await expect(coach).toBeChecked();
    await coach.click();
    await expect(page.getByText("Coach's name off. Saved.")).toBeVisible();
    await page.reload();
    await expect(
        page.getByRole("switch", { name: /The coach's name/ }),
    ).not.toBeChecked();
    await expectNothingHiddenSideways(page);
});
