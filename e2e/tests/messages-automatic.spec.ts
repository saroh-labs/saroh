// @covers app:/messages/automatic api:messages api:capabilities api:admin api:feature-flags
import type { Browser, Page, TestInfo } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { rollOutFlags, turnOn } from "../fixtures/global";
import { makeBusiness } from "../fixtures/own-business";
import { business } from "../fixtures/own-data";

/**
 * Messages › Automatic messages (WA5, U7), desk and phone, on a business
 * of Asha's own: with no WhatsApp number it says to connect first; with
 * one connected (in-memory Graph, pasted details) it lists Emails' rows
 * with a WhatsApp switch each, says there's no approved utility template
 * yet, and turning a row on offers Meta's ready-made ones.
 */
async function messagesBusiness(
    browser: Browser,
    page: Page,
    testInfo: TestInfo,
    connect: boolean,
) {
    const b = await makeBusiness(page, testInfo, "wa-auto");
    await rollOutFlags(browser, b, testInfo, ["MODULE_MESSAGES"]);
    await turnOn(page, b, "MESSAGES");
    if (connect) {
        await business(page.request, b.id).post("/inbox/whatsapp/manual", {
            token: "e2e-pasted-token",
            wabaId: "100200300",
            phoneNumberId: String(Date.now()) + String(testInfo.workerIndex),
        });
    }
    await page.goto(`/open/${b.id}`);
    return b;
}

test("without WhatsApp, Automatic messages says to connect first", async ({
    browser,
    page,
}, testInfo) => {
    test.setTimeout(120_000);
    await messagesBusiness(browser, page, testInfo, false);

    await page.goto("/messages/automatic");
    await expect(page.getByText("Connect WhatsApp first")).toBeVisible();
    await expect(
        page.getByRole("link", { name: "Connect WhatsApp" }),
    ).toHaveAttribute("href", "/messages/channels/whatsapp");
});

test("connected: Emails' rows with a WhatsApp switch, and no template yet offers Meta's", async ({
    browser,
    page,
}, testInfo) => {
    test.setTimeout(120_000);
    const b = await messagesBusiness(browser, page, testInfo, true);

    const view = await business(page.request, b.id).get<{
        groups: { rows: { key: string }[] }[];
    }>("/inbox/automatic");
    const keys = view.groups.flatMap((g) => g.rows.map((r) => r.key));
    expect(keys).toContain("INVOICE");
    expect(keys).not.toContain("SIGN_IN_CODE");

    await page.goto("/messages/automatic");
    await expect(
        page.getByText("No approved utility template yet"),
    ).toBeVisible();
    const invoices = page.getByRole("switch", {
        name: "Invoices and receipts on WhatsApp",
    });
    await expect(invoices).not.toBeChecked();
    await expect(
        page.getByRole("link", { name: "Edit words in Emails" }),
    ).toHaveAttribute("href", "/emails");

    await invoices.click();
    await expect(
        page.getByRole("dialog", { name: "Ready-made by Meta" }),
    ).toBeVisible();
});
