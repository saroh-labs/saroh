// @covers app:/open app:/sites api:sites pkg:site-blocks
import type { Locator, Page, TestInfo } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { pressUntil } from "../fixtures/press";
import { openReviewedSite } from "../fixtures/reviewer-editor";
import { useSession } from "../fixtures/sessions";
import { websiteAreaOn } from "../fixtures/website-area";
import { NORTHWIND_ORG, urls } from "../playwright.config";

/**
 * One layout picker (plan 2026-12-05-001 U8): the same pictures at add time
 * and in a placed section's Style tab, the recommended ones first and the
 * rest under More layouts, a strip on a phone, arrows to move and Enter to
 * pick.
 *
 * On Northwind, the business tests may write to. Picking a layout changes
 * its one site's draft, which other specs read, so those tests are
 * `@serial` and put the hero's layout back before they end. The add
 * dialog is only opened and closed.
 */

const onPhone = (testInfo: TestInfo) =>
    testInfo.project.name.startsWith("phone");

async function openEditor(page: Page): Promise<boolean> {
    await useSession(page);
    await page.goto(`${urls.APP_URL}/open/${NORTHWIND_ORG}`);
    await openReviewedSite(page);
    return websiteAreaOn(page);
}

const heroChip = (page: Page) =>
    page
        .getByRole("button", { name: /^Top of the page section, \d+ of \d+/ })
        .first();

const picker = (page: Page) =>
    page.locator('[data-layout-picker="hero"]').filter({ visible: true });

/** The layout the hero wears now, by its id. */
async function worn(page: Page): Promise<string> {
    const on = picker(page).locator(
        '[data-layout-choice][aria-pressed="true"]',
    );
    await expect(on).toHaveCount(1);
    return (await on.getAttribute("data-layout-choice")) ?? "";
}

/** A layout that needs nothing the hero may lack, other than `not`. */
function another(page: Page, not: string): Locator {
    for (const id of ["centered", "none", "answer"]) {
        if (id !== not) {
            return picker(page).locator(`[data-layout-choice="${id}"]`);
        }
    }
    throw new Error("no other layout");
}

/** The hero's Style tab, on a desk's inspector or a phone's section sheet. */
async function openStyle(page: Page) {
    const style = page
        .getByRole("tab", { name: "Style", exact: true })
        .filter({ visible: true });
    await pressUntil(heroChip(page), style, { timeout: 30_000 });
    await style.click();
    await expect(picker(page)).toBeVisible();
}

test.describe("the layout picker", { tag: "@serial" }, () => {
    test("Style › Layout: recommended first, a pick shows, Undo puts it back", async ({
        page,
    }, testInfo) => {
        test.skip(onPhone(testInfo), "The phone's strip is the next test.");
        test.skip(
            !(await openEditor(page)),
            "The Website area is off: the legacy inspector",
        );
        await openStyle(page);
        const group = picker(page);
        await expect(group).toContainText("Layout");
        await expect(group).toContainText("More layouts");
        await expect(
            group.locator("[data-layout-choice]").first(),
        ).toHaveAttribute("data-recommended", "");
        await expect(
            group.locator("[data-layout-choice]").first(),
        ).toContainText("Recommended");

        const before = await worn(page);
        const next = another(page, before);
        await next.click();
        await expect(next).toHaveAttribute("aria-pressed", "true");

        // The arrows move between layouts without picking; Enter picks.
        await next.focus();
        await page.keyboard.press("ArrowRight");
        const focused = page.locator("[data-layout-choice]:focus");
        await expect(focused).toHaveCount(1);
        await expect(next).toHaveAttribute("aria-pressed", "true");
        const moved = await focused.getAttribute("data-layout-choice");
        expect(moved).not.toBe(await next.getAttribute("data-layout-choice"));

        // One step back: the pick, as the top bar's Undo.
        await page
            .getByRole("button", { name: "Undo", exact: true })
            .filter({ visible: true })
            .first()
            .click();
        await expect.poll(() => worn(page)).toBe(before);
    });

    test("the phone's section sheet draws the layouts as a strip", async ({
        page,
    }, testInfo) => {
        test.skip(
            !onPhone(testInfo),
            "The desk's inspector is the test above.",
        );
        test.skip(
            !(await openEditor(page)),
            "The Website area is off: the legacy inspector",
        );
        expect(
            await page.evaluate(() => matchMedia("(pointer: coarse)").matches),
        ).toBe(true);
        await openStyle(page);
        const group = picker(page);
        await expect(group.locator("[data-scroll-x]")).toHaveCount(1);
        const box = await group
            .locator("[data-layout-choice]")
            .first()
            .boundingBox();
        expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);

        const before = await worn(page);
        const next = another(page, before);
        await next.scrollIntoViewIfNeeded();
        await next.click();
        await expect(next).toHaveAttribute("aria-pressed", "true");
        // Put back by picking the hero's own again.
        const own = group.locator(`[data-layout-choice="${before}"]`);
        await own.scrollIntoViewIfNeeded();
        await own.click();
        await expect(own).toHaveAttribute("aria-pressed", "true");

        const width = page.viewportSize()?.width ?? 0;
        await expect
            .poll(() =>
                page.evaluate(() => [
                    window.innerWidth,
                    document.documentElement.scrollWidth,
                ]),
            )
            .toEqual([width, width]);
    });
});

test("Add › a family's layouts, in the same picker", async ({
    page,
}, testInfo) => {
    test.skip(onPhone(testInfo), "The desk's library dialog.");
    test.skip(
        !(await openEditor(page)),
        "The Website area is off: today's chrome",
    );
    await page
        .locator("[data-editor-trail]")
        .getByRole("button", { name: /^Add/ })
        .click();
    await page
        .locator("[data-add-panel=desk]")
        .getByRole("button", { name: /^Browse all \d+ sections/ })
        .click();
    const library = page.getByRole("dialog", { name: "New section" });
    await library.getByRole("button", { name: /^Visit us/ }).click();
    const looks = page.getByRole("dialog", {
        name: "Choose a layout for Visit us",
    });
    await expect(looks).toBeVisible();
    // Each of the family's layouts the business can add, under its name.
    await expect
        .poll(() => looks.locator("[data-layout-picker]").count())
        .toBeGreaterThan(1);
    await page.keyboard.press("Escape");
    await expect(looks).toHaveCount(0);
});
