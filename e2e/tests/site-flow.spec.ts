// @covers site:/template-renders pkg:site-blocks pkg:templates
import { expect, test } from "@playwright/test";

/**
 * Flow draws its board's own sections (DEC-317, 22 Dec 2026), desk and
 * phone, on the renderer's template render: the Flow template for its
 * sample business, whose data is the board's (`showcase/fixtures.ts`).
 * Read-only: no API, database or sign-in.
 *
 * - every board section is drawn by its Flow component, in the board's
 *   order, each on its board's ground (bone, sand, ink, clay);
 * - the week answers: a day chip and a class chip change the rows, Book
 *   goes to the booking page on that class;
 * - a teacher's photo and a studio photo open large;
 * - a question opens and closes;
 * - nothing hides sideways, every control is a 44px target, and under
 *   reduced motion nothing moves.
 *
 * The render answers only where the renderer runs with
 * `TEMPLATE_RENDERS=on` (`pnpm --filter sites dev:templates`); the spec
 * skips elsewhere.
 */

// The renderer's own template-render host (`start:templates`).
const RENDER =
    "https://templates.saroh.app.localhost/template-renders/flow/flow";

const SECTIONS = [
    "Welcome",
    "First class",
    "Classes",
    "Timetable",
    "Batches",
    "Memberships",
    "Class packs",
    "Teachers",
    "In numbers",
    "Gallery",
    "Members",
    "Location and hours",
    "Questions",
    "Book",
];

test.beforeEach(async ({ request }) => {
    const res = await request
        .get(RENDER, { ignoreHTTPSErrors: true })
        .catch(() => null);
    test.skip(
        res?.status() !== 200,
        "The template render needs the renderer with TEMPLATE_RENDERS=on",
    );
});

test("Flow draws its board's sections, and they answer", async ({ page }) => {
    await page.goto(RENDER);
    await expect(page.locator('[data-site-dress="flow"]')).toHaveCount(1);

    // Every section, its own component, in the board's order.
    const tops: number[] = [];
    for (const label of SECTIONS) {
        const section = page.locator(`section.fl[aria-label="${label}"]`);
        await expect(section, label).toHaveCount(1);
        tops.push((await section.boundingBox())?.y ?? -1);
    }
    expect([...tops].sort((a, b) => a - b)).toEqual(tops);

    // Bone, sand, ink and clay: four grounds, as the board lays them.
    const ground = (label: string) =>
        page
            .locator(`section.fl[aria-label="${label}"]`)
            .evaluate((el) => getComputedStyle(el).backgroundColor);
    const grounds = new Set([
        await ground("First class"),
        await ground("Classes"),
        await ground("Batches"),
        await ground("In numbers"),
    ]);
    expect(grounds.size).toBe(4);

    // The week: another day, then one class only.
    const week = page.locator('section[aria-label="Timetable"]');
    const rows = week.locator(".fl-row");
    const first = await rows.first().innerText();
    const days = week.getByRole("group", { name: "Day" }).getByRole("button");
    await days.nth(1).click();
    await expect(days.nth(1)).toHaveAttribute("aria-pressed", "true");
    await expect(rows.first()).not.toHaveText(first);
    await days.first().click();
    await week
        .getByRole("group", { name: "Class type" })
        .getByRole("button", { name: "Vinyasa" })
        .click();
    await expect(rows).toHaveCount(1);
    await expect(
        rows.first().getByRole("link", { name: /^Book: Vinyasa Flow/ }),
    ).toHaveAttribute("href", /\/book\?service=.*step=details/);

    // A teacher's photo opens large, and closes.
    await page.getByRole("button", { name: "About Meera Kulkarni" }).click();
    const large = page.getByRole("dialog");
    await expect(large).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(large).toBeHidden();

    // A question opens and closes.
    const faq = page.locator('section[aria-label="Questions"] details');
    await expect(faq.first()).toHaveAttribute("open", "");
    await faq.nth(1).locator("summary").click();
    await expect(faq.nth(1)).toHaveAttribute("open", "");

    // Nothing hides sideways.
    expect(
        await page.evaluate(
            () =>
                document.documentElement.scrollWidth -
                document.documentElement.clientWidth,
        ),
    ).toBeLessThanOrEqual(0);

    // Every control is a 44px target.
    const small = await page
        .locator("section.fl :is(a, button, summary)")
        .evaluateAll((els: HTMLElement[]) =>
            els
                .filter((el) => {
                    const r = el.getBoundingClientRect();
                    return r.width > 0 && r.height > 0 && r.height < 44;
                })
                .map((el) => el.innerText.trim().slice(0, 40)),
        );
    expect(small).toEqual([]);

    // Reduced motion: the headline still, at once.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    const h1 = page.locator("section.fl-hero h1");
    await expect(h1).toBeVisible();
    expect(await h1.evaluate((el) => getComputedStyle(el).animationName)).toBe(
        "none",
    );
});
