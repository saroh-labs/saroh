// @covers site:/ site:/account site:/account/me site:/account/bookings site:/book api:site-accounts api:bookings api:sites pkg:site-blocks
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { urls } from "../playwright.config";
import {
    asNewVisitor,
    nameThenBook,
    readSiteCode,
    signInOnDetails,
    signInOnSheet,
    stepAction,
    stepOf,
} from "./site-codes";

/**
 * The customer account area on a merchant's site (round-2 plan A, A5),
 * against the running stack: the header's Sign in lands on the account's
 * Home, Your details shows the customer's details and receipts, a name change sticks,
 * and signing out leaves the header's Sign in again.
 *
 * The area ships dark (`SITE_ACCOUNT_AREA`, off until A6–A8 and A13 land),
 * so these run only on a stack started with `SITE_ACCOUNT_AREA=on` in both
 * the api and saroh.app; otherwise they are skipped, and the one check that
 * runs is that `/account` is not there.
 *
 * Runs on Northwind Supply, the base seed's site. It makes a new customer
 * per test (a new email and address) and changes only that customer.
 */

const renderer = new URL(urls.RENDERER_URL);
const SITE = `${renderer.protocol}//northwind.${renderer.host}`;
const areaOn = process.env.SITE_ACCOUNT_AREA === "on";

/** The account's tabs as this width shows them (one nav at a time). */
const tabsOf = (page: Page) =>
    page.locator('nav[aria-label="Account pages"]').filter({ visible: true });

/**
 * Your details' way in: the tab ("Details" until a desk), or the avatar
 * beside the title where a phone's bar holds five tabs and Your details
 * left it (U14).
 */
async function detailsLink(page: Page) {
    const avatar = page.locator("[data-account-avatar]").filter({
        visible: true,
    });
    return (await avatar.count()) > 0
        ? avatar
        : tabsOf(page).getByRole("link", { name: /^(Your d|D)etails$/ });
}

/** Your details' Name and contact card. */
const contact = (page: Page) =>
    page.getByRole("region", { name: "Name and contact" });

test.describe("the account area while it is switched off", () => {
    test.skip(areaOn, "the stack has the account area switched on");

    test("/account is not there, and the header has no Sign in", async ({
        page,
    }) => {
        const res = await page.goto(`${SITE}/account`);
        expect(res?.status()).toBe(404);
        await page.goto(SITE);
        // The header is drawn: before it is, no Sign in says nothing.
        await expect(page.getByRole("banner").first()).toBeVisible();
        await expect(
            page.getByRole("banner").getByRole("button", { name: "Sign in" }),
        ).toHaveCount(0);
    });
});

test.describe("the account area (A5)", () => {
    test.skip(!areaOn, "SITE_ACCOUNT_AREA is off on this stack");
    test.beforeEach(({ page }) => asNewVisitor(page));

    test("A new customer gives their name once, right after signing in", async ({
        page,
    }) => {
        const email = `name-${Date.now()}@example.in`;
        await page.goto(SITE);
        await page
            .getByRole("banner")
            .getByRole("button", { name: "Sign in" })
            .click();
        await signInOnSheet(page, email, "Asha Sample");

        await expect(page).toHaveURL(/\/account$/);
        // The account's greeting since the looks' account (10 Dec).
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            /^Good (morning|afternoon|evening), Asha\.$/,
        );
    });

    test("Sign in in the header lands on Home, and Your details keeps a name change", async ({
        page,
    }) => {
        const email = `a5-${Date.now()}@example.in`;
        await page.goto(SITE);
        await page
            .getByRole("banner")
            .getByRole("button", { name: "Sign in" })
            .click();
        await signInOnSheet(page, email);

        await expect(page).toHaveURL(/\/account$/);
        // Classic's account is the looks' (owner, 10 Dec): the greeting.
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            /^Good (morning|afternoon|evening)\.$/,
        );
        await expect(
            tabsOf(page).getByRole("link", { name: "Home" }),
        ).toHaveAttribute("aria-current", "page");

        // Your details' address is unchanged.
        await (await detailsLink(page)).click();
        await expect(page).toHaveURL(/\/account\/me$/);
        // The contact line of Name and contact; the emails card under it
        // says the same address in a sentence.
        await expect(
            contact(page).getByText(email, { exact: true }),
        ).toBeVisible();
        await expect(page.getByText("No receipts yet.")).toBeVisible();

        await page.getByRole("button", { name: "Edit" }).click();
        const sheet = page.getByRole("dialog");
        await sheet.getByLabel("Name").fill("Asha Rao");
        await sheet.getByRole("button", { name: "Save" }).click();
        await expect(page.getByText("Saved.")).toBeVisible();
        await page.reload();
        // The side menu says the name too; the details card is the one saved.
        await expect(
            page.getByRole("main").getByText("Asha Rao"),
        ).toBeVisible();

        // The site's own header and footer stay around the account (owner,
        // 10 Dec): their initials, and "My account" beside them (a screen
        // reader's only, on a phone).
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            "Your details",
        );
        await expect(page.getByRole("contentinfo")).toBeVisible();
        await expect(
            page.getByRole("banner").getByRole("link", { name: "My account" }),
        ).toHaveText(/^AR\s*My account$/);
        // A phone has the way back over the title (audit 14).
        await page.setViewportSize({ width: 390, height: 844 });
        await page.locator("[data-account-back]").click();
        await expect(page).toHaveURL(new RegExp(`^${SITE}/?$`));
    });

    test("changes the sign-in email with a code to the new address", async ({
        page,
    }) => {
        const email = `a5-old-${Date.now()}@example.in`;
        const next = `a5-new-${Date.now()}@example.in`;
        await page.goto(`${SITE}/account`);
        await page.getByRole("button", { name: "Sign in" }).first().click();
        await signInOnSheet(page, email);
        await page.goto(`${SITE}/account/me`);

        await page.getByRole("button", { name: "Change email" }).click();
        const sheet = page.getByRole("dialog");
        await sheet.getByLabel("New email").fill(next);
        await sheet.getByRole("button", { name: "Send code" }).click();
        const code = await readSiteCode(next);
        // The sixth digit sends the code: no button to press.
        await sheet.getByLabel("Code").fill(code);
        await expect(
            page.getByText(/Use that email to sign in from now on/),
        ).toBeVisible();
        await page.reload();
        await expect(
            contact(page).getByText(next, { exact: true }),
        ).toBeVisible();
    });

    test("Bookings: a booking made signed in is moved and cancelled by the customer (A6)", async ({
        page,
    }, testInfo) => {
        test.setTimeout(120_000);
        const email = `a6-${testInfo.project.name}-${Date.now()}@example.in`;

        // Book the walkthrough, signing in with the code inside Your
        // details, paying at the desk.
        await page.goto(`${SITE}/book?step=what`);
        await page
            .getByRole("radio", { name: /Warehouse walkthrough/ })
            .click();
        // Board C: each step's button moves on (who, when the walkthrough
        // has more than one person).
        while (stepOf(page) !== "when") {
            const before = stepOf(page);
            await stepAction(page).click();
            await expect.poll(() => stepOf(page)).not.toBe(before);
        }
        const openDays = page.getByRole("radio", { name: /times? free/ });
        await expect(openDays.first()).toBeVisible({ timeout: 15_000 });
        await openDays.nth((await openDays.count()) - 1).click();
        const times = page.locator('[role="radiogroup"] button[role="radio"]', {
            hasText: /^\d{1,2}:\d{2} [ap]m/,
        });
        await expect(times.first()).toBeVisible({ timeout: 15_000 });
        await times.first().click();
        await stepAction(page).click();
        await expect.poll(() => stepOf(page)).toBe("details");
        await signInOnDetails(page, email);
        // A new account: its name is asked once signed in.
        await nameThenBook(page, "Asha Rao", /Pay at the desk/);
        await expect(
            page.getByRole("heading", { name: "You're booked, Asha." }),
        ).toBeVisible({ timeout: 15_000 });

        // Coming up (board C, U13): the whole row is the booking. On a desk
        // it opens beside the list; on a phone, its own page. Move comes
        // first either way.
        await page.goto(`${SITE}/account/bookings`);
        const comingUp = page.getByRole("region", { name: "Coming up" });
        const row = comingUp.getByRole("link", {
            name: /^Warehouse walkthrough/,
        });
        await expect(row).toBeVisible();
        await row.click();

        // Move it to the first free time the sheet offers.
        await page
            .getByRole("button", { name: /^Move Warehouse walkthrough/ })
            .click();
        // The sheet is the booking page's day strip and the chosen day's
        // times (UX-055): it opens on the first day with a free time, and
        // a day with none is a disabled radio before it. Pick a time.
        const sheet = page.getByRole("dialog");
        const firstTime = sheet
            .getByRole("radio", { name: /^\d{1,2}:\d{2} [ap]m\b/ })
            .first();
        await expect(firstTime).toBeVisible({ timeout: 15_000 });
        await firstTime.click();
        await sheet.getByRole("button", { name: /^Move to / }).click();
        await expect(page.getByText(/^Moved to /)).toBeVisible();

        // Cancel it: the sheet says what happens, then it's Cancelled.
        await page
            .getByRole("button", { name: /^Cancel Warehouse walkthrough/ })
            .click();
        await expect(page.getByRole("dialog")).toContainText("Free to cancel");
        await page.getByRole("button", { name: "Yes, cancel it" }).click();
        await expect(page.getByText(/^Cancelled\./)).toBeVisible();
        await page.goto(`${SITE}/account/bookings`);
        await expect(
            page
                .getByRole("region", { name: "Cancelled" })
                .getByRole("link", { name: /^Warehouse walkthrough/ }),
        ).toBeVisible();
        await expect(comingUp.getByText("Nothing booked.")).toBeVisible();
    });

    test("sign out leaves the header's Sign in", async ({ page }) => {
        const email = `a5-out-${Date.now()}@example.in`;
        await page.goto(`${SITE}/account`);
        await page.getByRole("button", { name: "Sign in" }).first().click();
        await signInOnSheet(page, email);
        await page.goto(`${SITE}/account/me`);
        // Details has its own Signing out card beside the menu's Sign out.
        await page
            .getByRole("region", { name: "Signing out" })
            .getByRole("button", { name: "Sign out", exact: true })
            .click();
        await expect(page).toHaveURL(`${SITE}/`);
        await expect(
            page.getByRole("banner").getByRole("button", { name: "Sign in" }),
        ).toBeVisible();
    });

    test("one account design (DEC-229): a side menu on a desk, the bar on a phone, and a new customer's Home is the welcome alone", async ({
        page,
    }) => {
        const email = `u13-${Date.now()}@example.in`;
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(`${SITE}/account`);
        await page.getByRole("button", { name: "Sign in" }).first().click();
        await signInOnSheet(page, email);
        await expect(page).toHaveURL(/\/account$/);

        // Nothing yet: only the welcome, with the ways to book or order.
        const main = page.getByRole("main");
        await expect(main.getByRole("heading", { level: 2 })).toHaveText([
            "Nothing here yet",
        ]);
        await expect(
            page.getByRole("group", { name: "Waiting on you" }),
        ).toHaveCount(0);

        // Desk: the side menu is a column beside the page, Sign out at its
        // foot.
        const menu = tabsOf(page);
        await expect(menu.getByRole("link", { name: "Home" })).toHaveAttribute(
            "aria-current",
            "page",
        );
        await expect(
            menu.getByRole("button", { name: "Sign out", exact: true }),
        ).toBeVisible();
        const side = await menu.boundingBox();
        const body = await main.boundingBox();
        expect(side && body && side.x + side.width <= body.x).toBe(true);
        await menu.getByRole("link", { name: "Your details" }).click();
        await expect(page).toHaveURL(/\/account\/me$/);
        await expect(
            menu.getByRole("link", { name: "Your details" }),
        ).toHaveAttribute("aria-current", "page");

        // Phone: the tabs are the bar at the foot, the way back over the
        // title (U14).
        await page.setViewportSize({ width: 390, height: 844 });
        await expect(page.locator("[data-account-back]")).toBeVisible();
        const bar = await menu.boundingBox();
        expect(bar && bar.y + bar.height).toBeGreaterThan(800);
    });
});
