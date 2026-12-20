// @covers app:/messages/settings/quick-replies app:/messages/settings/team app:/messages/settings/opt-in api:messages api:capabilities api:admin
import type { Browser, Page, TestInfo } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { rollOutFlags, turnOn } from "../fixtures/global";
import type { OwnBusiness } from "../fixtures/own-business";
import { makeBusiness } from "../fixtures/own-business";
import { business } from "../fixtures/own-data";

/**
 * Messages › Settings (DEC-306, U4), desk and phone, on a business of
 * Asha's own (nothing else reads its replies or settings): a quick reply
 * is added, its shortcut is refused a second time, and it is deleted; the
 * team settings save and read back; and with no WhatsApp connected the
 * opt-in page says to connect it first.
 */
async function messagesBusiness(
    browser: Browser,
    page: Page,
    testInfo: TestInfo,
    prefix: string,
): Promise<OwnBusiness> {
    const b = await makeBusiness(page, testInfo, prefix);
    await rollOutFlags(browser, b, testInfo, ["MODULE_MESSAGES"]);
    await turnOn(page, b, "MESSAGES");
    await page.goto(`/open/${b.id}`);
    return b;
}

test("Quick replies: one is added, its shortcut is taken once, and it is deleted", async ({
    browser,
    page,
}, testInfo) => {
    test.setTimeout(120_000);
    const b = await messagesBusiness(browser, page, testInfo, "msg-qr");

    await page.goto("/messages/settings/quick-replies");
    await expect(page.getByText("No quick replies yet")).toBeVisible();

    const add = async (shortcut: string, reply: string) => {
        await page.getByRole("button", { name: "New quick reply" }).click();
        const sheet = page.getByRole("dialog", { name: "New quick reply" });
        await sheet.getByLabel("Shortcut").fill(shortcut);
        await sheet.getByLabel("Reply").fill(reply);
        await sheet.getByRole("button", { name: "Add quick reply" }).click();
        return sheet;
    };

    const first = await add("/Trial", "Your first class is free!");
    await expect(first).toHaveCount(0);
    await expect(page.getByText("/trial", { exact: true })).toBeVisible();

    const again = await add("trial", "Again");
    await expect(again.getByText(/shortcut is taken/)).toBeVisible();
    await again.getByRole("button", { name: "Cancel" }).click();

    await page.getByRole("button", { name: "Delete /trial" }).click();
    await page.getByRole("button", { name: "Delete quick reply" }).click();
    await expect(page.getByText("No quick replies yet")).toBeVisible();
    const left = await business(page.request, b.id).get<{
        replies: unknown[];
    }>("/inbox/quick-replies");
    expect(left.replies).toEqual([]);
});

test("Team and alerts: an away message saves and reads back", async ({
    browser,
    page,
}, testInfo) => {
    test.setTimeout(120_000);
    await messagesBusiness(browser, page, testInfo, "msg-team");

    await page.goto("/messages/settings/team");
    const away = page.getByLabel("Away message");
    await expect(away).toBeVisible();
    await page.getByRole("switch", { name: "When you're closed" }).click();
    const save = page.getByRole("button", { name: "Save", exact: true });
    await save.click();
    await expect(
        page.getByText("Write the away message, or turn it off."),
    ).toBeVisible();

    await away.fill("We're closed now; we reply at 6 am.");
    await save.click();
    await expect(page.getByText("Saved.").first()).toBeVisible();

    await page.reload();
    await expect(away).toHaveValue("We're closed now; we reply at 6 am.");
    await expect(
        page.getByRole("switch", { name: "When you're closed" }),
    ).toBeChecked();
});

test("Opt-in and QR: without WhatsApp connected, it says to connect it first", async ({
    browser,
    page,
}, testInfo) => {
    test.setTimeout(120_000);
    await messagesBusiness(browser, page, testInfo, "msg-optin");

    await page.goto("/messages/settings/opt-in");
    await expect(page.getByText("Connect WhatsApp first")).toBeVisible();
    await expect(
        page.getByRole("link", { name: "Connect WhatsApp" }),
    ).toHaveAttribute("href", "/messages/channels/whatsapp");
});
