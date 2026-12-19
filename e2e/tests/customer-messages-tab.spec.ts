// @covers app:/customers api:customer-workspace
import { expect, test } from "@playwright/test";

import { rollOutFlags, turnOn } from "../fixtures/global";
import { makeBusiness } from "../fixtures/own-business";
import { urls } from "../playwright.config";

/**
 * A customer's Messages tab (WA14), desk and phone, on a business of
 * Asha's own: the timeline of every channel with its "via" label, and
 * "How <name> hears from you" beside it, where the team records a yes or
 * a no. The merge, order and paging of the timeline and the customer's own
 * stops are the API's `customer-messages.db.spec.ts`.
 *
 * Owns its business and customer, so it runs beside every other spec.
 * A new customer's tab shows once Messages (or Emails) is on.
 */
test.describe("Customer › Messages (WA14)", () => {
    test("shows every channel's messages and how they hear from you", async ({
        browser,
        page,
    }, testInfo) => {
        test.setTimeout(120_000);
        const b = await makeBusiness(page, testInfo, "wa14");
        await rollOutFlags(browser, b, testInfo, ["MODULE_MESSAGES"]);
        await turnOn(page, b, "MESSAGES");
        const headers = { "x-organization-id": b.id, origin: urls.APP_URL };
        const added = await page.request.post(
            `${urls.API_URL}/organizations/${b.id}/customers`,
            {
                headers,
                data: {
                    firstName: "Meera",
                    lastName: "Sharma",
                    // With a number the panel shows the WhatsApp switches;
                    // without one it says to add one (consent-panel.test.tsx).
                    phone: "+91 98765 43210",
                    email: `meera-${testInfo.project.name}-${Date.now()}@example.com`,
                },
            },
        );
        expect(added.ok(), await added.text()).toBe(true);
        const { contactId } = (await added.json()) as { contactId: string };

        await page.goto(`/open/${b.id}`);
        // The app keeps a business's modules for 30 s (gate-memo.ts); a new
        // epoch reads them fresh, with Messages now on.
        await page.context().addCookies([
            {
                name: "gate_epoch",
                value: `wa14-${Date.now().toString(36)}`,
                url: urls.APP_URL,
            },
        ]);
        await page.goto(`/customers/${contactId}?tab=msg`);

        const panel = page.getByRole("complementary", {
            name: "How Meera hears from you",
        });
        await expect(panel).toBeVisible();
        await expect(panel).toContainText("Booking and payment messages");
        await expect(panel).toContainText("Not asked");

        // The team records her yes to email offers, then takes it back.
        const offers = panel.getByRole("switch").nth(2);
        await offers.click();
        await expect(panel).toContainText(/Yes · /);
        await expect(panel).toContainText("Set by your team.");
        await offers.click();
        await expect(panel).toContainText(/Stopped · /);

        // A reply lands in the timeline, marked with where it went.
        const answer = `See you on Thursday. (${Date.now()})`;
        await page.getByRole("textbox", { name: /^Reply to / }).fill(answer);
        await page.getByRole("button", { name: "Send reply" }).click();
        const list = page.getByRole("list", { name: "Messages with Meera" });
        await expect(list).toContainText(answer, { timeout: 15_000 });
        await expect(list).toContainText("via Website");

        // Nothing sideways at this width.
        const width = page.viewportSize()?.width ?? 0;
        await expect
            .poll(() =>
                page.evaluate(() => document.documentElement.scrollWidth),
            )
            .toBeLessThanOrEqual(width);
    });
});
