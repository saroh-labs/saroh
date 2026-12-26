// @covers accounts:/login app:/open app:/ api:home api:orders api:invoices api:payments
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { expectNothingHiddenSideways } from "../fixtures/hidden-sideways";
import { phoneHome } from "../fixtures/home";
import { ownOverdueBill } from "../fixtures/own-data";
import { pressUntil } from "../fixtures/press";
import { openNorthwindAs } from "../fixtures/roles";

/**
 * Home after DEC-310, as Northwind's owner, at a desk and on a phone:
 * everything DEC-171 built is still there (the tiles, Today, How it's
 * going, New) and the added pieces are drawn beside it: Money in this week
 * with its chart said in words, Owed to you (with Remind all at a desk),
 * How you were paid this week (Paid this week on a phone), and Needs you
 * as one ranked list whose chips narrow it, whose advice folds under
 * "Show N more" (· not urgent, when only advice waits) and whose Call is only ever a tel: link.
 *
 * Nothing is pressed that writes (Remind all is looked at, never pressed),
 * so nothing here needs @serial. The money cards' test makes the overdue
 * bill it looks for: the e2e seed bills nobody at Northwind.
 */

/** The layout Home draws at this width: both are in the page, one shows. */
const layout = (page: Page) =>
    page.locator("[data-home-layout]").filter({ visible: true });

const card = (page: Page, name: "money" | "owed" | "paid") =>
    layout(page).locator(`[data-home-card="${name}"]`);

const ranked = (page: Page) => layout(page).locator("[data-ranked-needs]");

async function openHome(page: Page) {
    await openNorthwindAs(page, "owner");
    await page.goto("/");
    await expect(ranked(page)).toBeVisible();
}

/** Each row's lead ("Order", "Money"…), its first child. */
const leads = (rows: Locator) =>
    rows.evaluateAll((els) =>
        els.map((el) => el.firstElementChild?.textContent.trim() ?? ""),
    );

test.describe("Home keeps what it had and adds the money cards (DEC-310)", () => {
    test("the kept pieces are all still there", async ({ page }) => {
        await openHome(page);
        const home = layout(page);
        await expect(
            home.getByRole("list", { name: "Today at a glance" }),
        ).toBeVisible();
        await expect(
            home.getByRole("region", { name: "How it's going" }),
        ).toBeVisible();
        await expect(
            page
                .getByRole("button", { name: "New", exact: true })
                .filter({ visible: true }),
        ).toBeVisible();
        // A phone opens the day from its Next line; Today is the desk's column.
        if (!phoneHome(page)) {
            await expect(
                home.getByRole("region", { name: "Today", exact: true }),
            ).toBeVisible();
        }
    });

    test("Money in this week, Owed to you and How you were paid", async ({
        page,
    }) => {
        test.setTimeout(90_000);
        await openNorthwindAs(page, "owner");
        await ownOverdueBill(page.request, test.info());
        await openHome(page);
        const phone = phoneHome(page);

        const money = card(page, "money");
        await expect(
            money.getByRole("heading", { name: /^Money in/ }),
        ).toBeVisible();
        // The chart is said in words for a screen reader.
        await expect(money.getByRole("img")).toHaveAttribute(
            "aria-label",
            /^This week .+ so far, against .+ last week/,
        );

        const owed = card(page, "owed");
        await expect(
            owed.getByRole("heading", { name: "Owed to you" }),
        ).toBeVisible();
        await expect(owed).toContainText(/\d+ bills?/);
        if (!phone) {
            // Looked at, never pressed: it would remind real bills.
            await expect(
                owed.getByRole("button", { name: "Remind all" }),
            ).toBeVisible();
        }

        await expect(
            card(page, "paid").getByRole("heading", {
                name: phone ? "Paid this week" : "How you were paid this week",
                exact: true,
            }),
        ).toBeVisible();
    });

    test("Needs you is one ranked list: chips narrow it, the rest folds, Call dials", async ({
        page,
    }) => {
        await openHome(page);
        const list = ranked(page);
        const rows = list.locator("[data-need-row]");
        await expect(rows.first()).toBeVisible();
        await expect(list).toContainText(
            "Most urgent first: money that's late, then people waiting on you",
        );

        // Call is only ever a phone link, never a button that does something.
        await expect(list.getByRole("button", { name: "Call" })).toHaveCount(0);
        const calls = await list
            .getByRole("link", { name: "Call" })
            .evaluateAll((els) => els.map((el) => el.getAttribute("href")));
        for (const href of calls) expect(href).toMatch(/^tel:\+?\d{6,}$/);

        // The chips are the desk's.
        const chips = list.getByRole("radio");
        if (phoneHome(page)) {
            await expect(chips).toHaveCount(0);
        } else {
            test.skip(
                (await chips.count()) < 3,
                "Northwind's Needs you has fewer than two kinds",
            );
            for (const [kind, lead] of [
                ["ORDERS", "Order"],
                ["BILLS", "Money"],
            ] as const) {
                const chip = list.locator(`[data-kind="${kind}"]`);
                if ((await chip.count()) === 0) continue;
                await pressUntil(
                    chip,
                    async () =>
                        (await chip.getAttribute("aria-checked")) === "true",
                );
                await expect(
                    list.locator(`[data-kind-actions="${kind}"]`),
                ).toBeVisible();
                await expect
                    .poll(async () => [...new Set(await leads(rows))])
                    .toEqual([lead]);
            }
            const all = list.locator('[data-kind="ALL"]');
            await all.click();
            await expect(all).toHaveAttribute("aria-checked", "true");
            await expect(list.locator("[data-kind-actions]")).toHaveCount(0);
        }

        // The advice, and any row past the twelfth, waits under the fold
        // until asked for.
        const fold = list.locator("[data-fold]");
        test.skip(
            (await fold.count()) === 0,
            "Northwind has nothing not urgent",
        );
        await expect(fold).toHaveText(/^Show \d+ more( · not urgent)?$/);
        await expect(list.locator('[data-when="notUrgent"]')).toHaveCount(0);
        await pressUntil(fold, list.locator('[data-when="notUrgent"]'));
        await expect(
            list.locator('[data-when="notUrgent"]').getByRole("heading"),
        ).toHaveText(/^Not urgent · \d+$/);
        await expect(fold).toHaveCount(0);
    });

    test("on a phone nothing scrolls sideways at 390 or 320", async ({
        page,
    }) => {
        test.skip(!phoneHome(page), "The phone's Home");
        await openHome(page);
        for (const size of [
            { width: 390, height: 844 },
            { width: 320, height: 640 },
        ]) {
            await page.setViewportSize(size);
            await expect(card(page, "money")).toBeVisible();
            await expect
                .poll(() =>
                    page.evaluate(() => ({
                        vw: window.innerWidth,
                        sw: document.documentElement.scrollWidth,
                    })),
                )
                .toEqual({ vw: size.width, sw: size.width });
            await expectNothingHiddenSideways(page);
        }
    });
});
