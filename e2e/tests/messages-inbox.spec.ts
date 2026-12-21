// @covers app:/messages app:/messages/templates api:messages api:messaging api:capabilities api:admin api:feature-flags api:home
import { createHmac } from "node:crypto";

import type { Page, TestInfo } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { rollOutFlags, turnOn } from "../fixtures/global";
import type { OwnBusiness } from "../fixtures/own-business";
import { makeBusiness } from "../fixtures/own-business";
import { business } from "../fixtures/own-data";
import { urls } from "../playwright.config";

/**
 * Messages › Inbox (WA2, WA8, DEC-306, U5), desk and phone, on a business
 * of Asha's own with WhatsApp connected on the stack's in-memory Graph
 * (`MESSAGES_FAKE=1`, `MESSAGES_MANUAL_CONNECT=1`). A customer's message
 * is seeded the way Meta sends it: a webhook signed with the stack's
 * throwaway app secret (`META_APP_SECRET` in CI and prepush). The chat
 * opens with the reply window open; "/" brings in a quick reply, which is
 * sent; a note is kept for the team; Done files it. On a phone the list
 * and the chat take turns, and Messages' sub-pages are one tap away.
 */

/** The stack's throwaway secret (ci.yml, prepush.sh): never a real one. */
const META_APP_SECRET = "e2e-meta-app-secret-not-real";

async function connected(
    browser: Parameters<typeof rollOutFlags>[0],
    page: Page,
    testInfo: TestInfo,
): Promise<{ b: OwnBusiness; phoneNumberId: string }> {
    const b = await makeBusiness(page, testInfo, "wa-inbox");
    await rollOutFlags(browser, b, testInfo, ["MODULE_MESSAGES"]);
    await turnOn(page, b, "MESSAGES");
    const phoneNumberId = `${Date.now()}${testInfo.workerIndex}`;
    await business(page.request, b.id).post("/inbox/whatsapp/manual", {
        token: "e2e-pasted-token",
        wabaId: "100200300",
        phoneNumberId,
    });
    await page.goto(`/open/${b.id}`);
    return { b, phoneNumberId };
}

/** A customer's text, as Meta posts it to the webhook, signed. */
async function customerWrites(
    page: Page,
    phoneNumberId: string,
    text: string,
): Promise<void> {
    const body = JSON.stringify({
        object: "whatsapp_business_account",
        entry: [
            {
                id: "100200300",
                changes: [
                    {
                        field: "messages",
                        value: {
                            messaging_product: "whatsapp",
                            metadata: {
                                display_phone_number: "15550100000",
                                phone_number_id: phoneNumberId,
                            },
                            contacts: [
                                {
                                    profile: { name: "Meera Sharma" },
                                    wa_id: "15550100099",
                                },
                            ],
                            messages: [
                                {
                                    from: "15550100099",
                                    id: `wamid.e2e-${phoneNumberId}`,
                                    timestamp: String(
                                        Math.floor(Date.now() / 1000),
                                    ),
                                    type: "text",
                                    text: { body: text },
                                },
                            ],
                        },
                    },
                ],
            },
        ],
    });
    const signature = `sha256=${createHmac("sha256", META_APP_SECRET).update(body).digest("hex")}`;
    const res = await page.request.post(
        `${urls.API_URL}/public/webhooks/meta`,
        {
            headers: {
                "content-type": "application/json",
                "x-hub-signature-256": signature,
            },
            data: body,
        },
    );
    expect(res.ok(), await res.text()).toBe(true);
}

test("a customer's WhatsApp message is answered with a quick reply, noted and marked done", async ({
    browser,
    page,
}, testInfo) => {
    test.setTimeout(150_000);
    const { b, phoneNumberId } = await connected(browser, page, testInfo);
    const api = business(page.request, b.id);
    await api.post("/inbox/quick-replies", {
        shortcut: "trial",
        body: "Your first class is free!",
    });
    await customerWrites(page, phoneNumberId, "Can I bring a friend tomorrow?");
    // The webhook is applied by its job: wait for the conversation.
    await expect
        .poll(
            async () =>
                (await api.get<{ rows: unknown[] }>("/inbox/conversations"))
                    .rows.length,
            { timeout: 30_000 },
        )
        .toBe(1);

    await page.goto("/messages");
    const list = page.getByRole("region", { name: "Conversations" });
    await list.getByRole("button", { name: /Meera Sharma/ }).click();
    await expect(page).toHaveURL(/chat=WHATSAPP%3A|chat=WHATSAPP:/);
    const chat = page.getByRole("region", {
        name: "Conversation",
        exact: true,
    });
    await expect(
        chat.getByText("Can I bring a friend tomorrow?"),
    ).toBeVisible();
    await expect(chat.getByText(/Window open/)).toBeVisible();
    // An unknown number: "Who is this?" sits in the header (WA17).
    await expect(
        chat.getByRole("button", { name: "Who is this?" }),
    ).toBeVisible();

    const box = chat.getByLabel("Reply to Meera");
    await box.fill("/tr");
    await expect(chat.getByRole("option", { name: /\/trial/ })).toBeVisible();
    await box.press("Enter");
    await expect(box).toHaveValue("Your first class is free!");
    await chat.getByRole("button", { name: "Send", exact: true }).click();
    await expect(chat.getByText("Your first class is free!")).toBeVisible();
    await expect(chat.getByText(/You · .*(Sending|Sent)/)).toBeVisible();

    await chat.getByRole("radio", { name: "Note" }).click();
    await chat.getByLabel("Note for your team").fill("Riya is her friend");
    await chat.getByRole("button", { name: "Add note" }).click();
    await expect(
        chat.getByText("Note · only your team sees this"),
    ).toBeVisible();

    await chat.getByRole("button", { name: "Mark done" }).click();
    await expect(chat.getByRole("button", { name: "Reopen" })).toBeVisible();

    if ((page.viewportSize()?.width ?? 0) < 1100) {
        // On a phone the chat stands alone; Back brings the list again.
        await expect(list).toBeHidden();
        await chat
            .getByRole("button", { name: "Back to conversations" })
            .click();
        await expect(list).toBeVisible();
    }
});

test("on a phone, Messages' sub-pages show which one is open", async ({
    browser,
    page,
}, testInfo) => {
    test.skip(
        (page.viewportSize()?.width ?? 0) >= 760,
        "the desk lists every page beside the content",
    );
    const b = await makeBusiness(page, testInfo, "wa-nav");
    await rollOutFlags(browser, b, testInfo, ["MODULE_MESSAGES"]);
    await turnOn(page, b, "MESSAGES");
    await page.goto(`/open/${b.id}`);
    await page.goto("/messages/templates");
    const pages = page.getByRole("navigation", { name: "Send pages" });
    await expect(
        pages.getByRole("link", { name: "Templates" }),
    ).toHaveAttribute("aria-current", "page");
    await pages.getByRole("link", { name: "Automatic messages" }).click();
    await expect(page).toHaveURL(/\/messages\/automatic$/);
});
