// @covers app:/emails app:/open api:communications api:capabilities api:admin
import { expect, test } from "@playwright/test";

import { emailRow, emailsBusiness, listRow } from "../fixtures/emails-area";
import { pressUntil } from "../fixtures/press";
import { onPhone } from "../fixtures/roles";

/**
 * Emails › Emails to customers (list E, DEC-303, U10), desk and phone: the
 * rows grouped by what the customer is doing, a switch that saves and
 * stays after a reload, "Always on" rows with no switch, and on a phone
 * the pill tabs and a row that opens the one-email screen.
 *
 * A business of Asha's own with Payments on, so the renewal invoice is
 * listed with its switch and flipping it is read by nothing else.
 */

test("groups by the customer's moment; a switch saves and stays; Always on has none", async ({
    browser,
    page,
}, testInfo) => {
    test.setTimeout(120_000);
    const b = await emailsBusiness(browser, page, testInfo, "em-list");
    const renewal = await emailRow(page, b.id, "RENEWAL_INVOICE");
    expect(renewal.switch?.on).toBe(true);
    const invoices = await emailRow(page, b.id, "INVOICE");

    await page.goto("/emails");

    // Grouped, in the customer's order: signing in before paying.
    const groups = page.getByRole("region").filter({ visible: true });
    await expect(
        groups.filter({ has: page.getByText("Sign-in codes") }),
    ).toHaveCount(1);
    await expect
        .poll(() =>
            groups.evaluateAll((els) =>
                els.map((el) => el.getAttribute("aria-label")),
            ),
        )
        .toEqual(
            expect.arrayContaining(["Signing in", "Invoices and payments"]),
        );
    const order = await groups.evaluateAll((els) =>
        els.map((el) => el.getAttribute("aria-label")),
    );
    expect(order.indexOf("Signing in")).toBeLessThan(
        order.indexOf("Invoices and payments"),
    );

    // Always on: the words, never a switch.
    const always = listRow(page, invoices.label);
    await expect(always).toContainText("Always on");
    await expect(always.getByRole("switch")).toHaveCount(0);

    // The renewal invoice's switch: off, saved, and still off after a reload.
    const toggle = page
        .getByRole("switch", { name: `${renewal.label} on`, exact: true })
        .filter({ visible: true });
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await pressUntil(
        toggle,
        async () => (await toggle.getAttribute("aria-checked")) === "false",
    );
    await expect
        .poll(
            async () =>
                (await emailRow(page, b.id, "RENEWAL_INVOICE")).switch?.on,
        )
        .toBe(false);
    await page.reload();
    await expect(toggle).toHaveAttribute("aria-checked", "false");
});

test("a phone shows the area's pill tabs, and a row opens that one email", async ({
    browser,
    page,
}, testInfo) => {
    test.skip(!onPhone(page), "The pills and tapping a row are the phone's.");
    test.setTimeout(120_000);
    const b = await emailsBusiness(browser, page, testInfo, "em-tap");
    const invoices = await emailRow(page, b.id, "INVOICE");

    await page.goto("/emails");
    const pills = page.getByRole("navigation", { name: "Emails sections" });
    await expect(pills).toBeVisible();
    await expect(pills.getByRole("link", { name: "Look" })).toBeVisible();
    await expect(pills.getByRole("link", { name: "Sending" })).toBeVisible();
    expect(
        await page.evaluate(
            () => window.matchMedia("(pointer: coarse)").matches,
        ),
    ).toBe(true);

    const open = listRow(page, invoices.label).getByRole("link", {
        name: invoices.label,
    });
    await expect(async () => {
        await open.click({ timeout: 5_000 });
        await expect(page).toHaveURL(/\/emails\/INVOICE$/, { timeout: 3_000 });
    }).toPass({ timeout: 20_000 });
    await expect(
        page.getByRole("heading", { name: invoices.label }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Edit email" })).toBeVisible();
});
