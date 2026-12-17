// @covers app:/messages/channels app:/messages/channels/whatsapp api:messages api:capabilities api:admin api:feature-flags
import { expect, test } from "@playwright/test";

import { rollOut, turnOn } from "../fixtures/global";
import { makeBusiness } from "../fixtures/own-business";
import { business } from "../fixtures/own-data";

/**
 * Messages › WhatsApp, connected (DEC-306, U2, WA1 and WA10), desk and
 * phone, on the stack's in-memory WhatsApp (`MESSAGES_FAKE=1`): a business
 * of Asha's own connects by pasted details (`MESSAGES_MANUAL_CONNECT=1`);
 * Channels shows WhatsApp connected, its page shows the number, the Meta
 * link and Disconnect; disconnecting after the confirm brings back the
 * connect card. Its own business, so no @serial.
 */

test("a connected WhatsApp number shows on Channels and its page, and disconnects", async ({
    browser,
    page,
}, testInfo) => {
    test.setTimeout(120_000);
    const b = await makeBusiness(page, testInfo, "wa-con");
    await rollOut(browser, page, b, testInfo, [
        "MODULE_PAYMENTS",
        "MODULE_MESSAGES",
    ]);
    await turnOn(page, b, "MESSAGES");
    await business(page.request, b.id).post("/inbox/whatsapp/manual", {
        token: "e2e-pasted-token",
        wabaId: "100200300",
        phoneNumberId: String(Date.now()) + String(testInfo.workerIndex),
    });
    await page.goto(`/open/${b.id}`);

    await page.goto("/messages/channels");
    const row = page.getByRole("listitem").filter({ hasText: "WhatsApp" });
    await expect(row.getByText("Connected", { exact: true })).toBeVisible();
    await expect(row.getByText(/\+1 555 010 0000/)).toBeVisible();

    await page.goto("/messages/channels/whatsapp");
    await expect(page.getByText("+1 555 010 0000").first()).toBeVisible();
    await expect(
        page.getByRole("link", { name: "Manage on Meta" }),
    ).toHaveAttribute("href", /business\.facebook\.com/);
    await expect(
        page.getByRole("link", {
            name: "Add a payment method in WhatsApp Manager",
        }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Disconnect", exact: true }).click();
    await page.getByRole("button", { name: "Disconnect WhatsApp" }).click();
    await expect(
        page.getByRole("heading", { name: "Connect your WhatsApp number" }),
    ).toBeVisible();
});
