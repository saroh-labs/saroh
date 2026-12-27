import type { Browser, Locator, Page, TestInfo } from "@playwright/test";
import { expect } from "@playwright/test";

import { ignoreHTTPSErrors, urls } from "../playwright.config";
import { rollOut, turnOn } from "./global";
import type { OwnBusiness } from "./own-business";
import { makeBusiness } from "./own-business";
import { business, stamp } from "./own-data";
import { onPhone } from "./roles";
import { useSession } from "./sessions";

/**
 * The Emails area (DEC-303, ADR-012) on a business of Asha's own, so what a
 * spec flips, edits or saves is read by nothing else and runs beside every
 * other test. Payments is rolled out and on, so the renewal invoice and the
 * failed autopay charge are listed with their switches (U10); `emails`
 * (default) also rolls MODULE_EMAILS out and turns Emails on.
 */
export async function emailsBusiness(
    browser: Browser,
    page: Page,
    testInfo: TestInfo,
    prefix: string,
    { emails = true }: { emails?: boolean } = {},
): Promise<OwnBusiness> {
    const b = await makeBusiness(page, testInfo, prefix);
    await rollOut(browser, page, b, testInfo, [
        "MODULE_PAYMENTS",
        ...(emails ? ["MODULE_EMAILS"] : []),
    ]);
    if (emails) await turnOn(page, b, "EMAILS");
    await page.goto(`/open/${b.id}`);
    return b;
}

/** Roll MODULE_EMAILS out to (or back from) a business, as Sam would. */
export async function rollOutEmails(
    browser: Browser,
    orgId: string,
    enabled: boolean,
    testInfo: TestInfo,
): Promise<void> {
    const context = await browser.newContext({ ignoreHTTPSErrors });
    try {
        const staff = await context.newPage();
        await useSession(staff, "staff");
        const res = await staff.request.put(
            `${urls.API_URL}/admin/flags/MODULE_EMAILS/organizations/${orgId}`,
            {
                headers: { origin: urls.ADMIN_URL },
                data: {
                    enabled,
                    reason: "Emails browser test (U14)",
                    idempotencyKey: `emails-${enabled ? "on" : "off"}-${stamp(testInfo)}`,
                },
            },
        );
        expect(res.ok(), `MODULE_EMAILS: ${await res.text()}`).toBe(true);
    } finally {
        await context.close();
    }
}

export interface ListedEmail {
    key: string;
    label: string;
    switch: { kind: string; on: boolean; canChange: boolean } | null;
    wording: "saroh" | "edited";
}

/** The list as the API answers it, every group's rows in order. */
export async function listedEmails(
    page: Page,
    orgId: string,
): Promise<{ groups: { label: string; rows: ListedEmail[] }[] }> {
    return business(page.request, orgId).get("/customer-emails");
}

export async function emailRow(
    page: Page,
    orgId: string,
    key: string,
): Promise<ListedEmail> {
    const list = await listedEmails(page, orgId);
    const row = list.groups.flatMap((g) => g.rows).find((r) => r.key === key);
    if (!row) throw new Error(`${key} is not listed`);
    return row;
}

/**
 * One row of the list, the desk's table row or the phone's inset row,
 * whichever this project shows (both are drawn; CSS hides one).
 */
export const listRow = (page: Page, label: string): Locator =>
    page
        .getByRole("listitem")
        .filter({ hasText: label })
        .filter({ visible: true });

/**
 * How many "Emails" rows the menu holds: the desk's rail, or on a phone the
 * bottom bar and the More sheet's Online group together (with few modules
 * on, a row can sit on the bar).
 */
export async function emailsInMenu(page: Page): Promise<number> {
    await page.goto("/");
    const emails = 'a[href="/emails"]';
    if (!onPhone(page)) {
        const rail = page.getByRole("navigation", { name: "Primary" });
        await expect(rail.getByRole("link").first()).toBeVisible();
        return rail.locator(emails).count();
    }
    const bar = page.getByRole("navigation", { name: "Main" });
    await expect(bar.getByRole("link").first()).toBeVisible();
    const onBar = await bar.locator(emails).count();
    const more = bar.getByRole("button", { name: /^More/ });
    if ((await more.count()) === 0) return onBar;
    const sheet = page.getByRole("dialog", { name: "Everything else" });
    await expect(async () => {
        await more.click();
        await expect(sheet).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 20_000 });
    await expect(sheet.getByRole("link").first()).toBeVisible();
    const inSheet = await sheet
        .getByRole("group", { name: "Online", exact: true })
        .locator(emails)
        .count();
    await sheet.getByRole("button", { name: "Close" }).click();
    return onBar + inSheet;
}

/** The editor's email, inside its sandboxed frame. */
export const canvas = (page: Page) =>
    page.frameLocator('iframe[title="The email, with sample details"]');

/** The words field of the block open in the inspector (aside or sheet). */
export const wordsField = (page: Page) =>
    page.getByLabel("Words", { exact: true }).filter({ visible: true });
