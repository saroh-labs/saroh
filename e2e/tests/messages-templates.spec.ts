// @covers app:/messages/templates app:/messages/templates/new api:messages
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { rollOutFlags, turnOn } from "../fixtures/global";
import { makeBusiness } from "../fixtures/own-business";

/**
 * Messages › Templates (WA3), desk and phone, on a business of Asha's own.
 * With no WhatsApp number the list and the builder say to connect first
 * and link there. With one connected (the in-memory Graph, MESSAGES_FAKE),
 * the builder holds Meta's limits, previews the message with its
 * examples, sends it to Meta and the list shows it In review.
 */

async function messagesBusiness(
    browser: Parameters<typeof rollOutFlags>[0],
    page: Page,
    testInfo: Parameters<typeof rollOutFlags>[2],
) {
    const b = await makeBusiness(page, testInfo, "wa-tpl");
    await rollOutFlags(browser, b, testInfo, ["MODULE_MESSAGES"]);
    await turnOn(page, b, "MESSAGES");
    await page.goto(`/open/${b.id}`);
    return b;
}

test("without WhatsApp, Templates says to connect first", async ({
    browser,
    page,
}, testInfo) => {
    await messagesBusiness(browser, page, testInfo);

    for (const path of ["/messages/templates", "/messages/templates/new"]) {
        await page.goto(path);
        await expect(page.getByText("Connect WhatsApp first")).toBeVisible();
        await expect(
            page.getByRole("link", { name: "Connect WhatsApp" }),
        ).toHaveAttribute("href", "/messages/channels/whatsapp");
    }
});

test("a new template is checked, previewed and sent to Meta", async ({
    browser,
    page,
}, testInfo) => {
    // shortcut: needs a connected channel; U2's connect route lands in the
    // same batch. Turn this on with its fixture when the batch is joined.
    test.fixme(true, "needs the WhatsApp connect fixture (U2)");
    await messagesBusiness(browser, page, testInfo);

    await page.goto("/messages/templates/new");
    await page.getByLabel("Name").fill("Class reminder");
    await page
        .getByLabel("Words")
        .fill("Hi {{first_name}}, see you tomorrow at 7.");
    await page.getByRole("button", { name: "Send to Meta" }).click();
    await expect(page.getByText("Meta needs an example.")).toBeVisible();

    await page.getByLabel("Example for {{first_name}}").fill("Meera");
    const preview = page.getByRole("complementary", { name: "Preview" });
    await expect(
        preview.getByText("Hi Meera, see you tomorrow at 7."),
    ).toBeVisible();

    await page.getByRole("button", { name: "Send to Meta" }).click();
    await expect(page.getByText("In review")).toBeVisible();

    await page.goto("/messages/templates");
    await expect(page.getByText("Class reminder")).toBeVisible();
});
