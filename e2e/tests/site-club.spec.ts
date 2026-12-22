// @covers site:/template-renders pkg:site-blocks pkg:templates
import { expect, test } from "@playwright/test";

/**
 * Club draws its board's own sections (DEC-317, 22 Dec 2026), desk and
 * phone, on the renderer's template render: the Club template for its
 * sample business, whose data is the board's (`showcase/fixtures.ts`).
 * Read-only: no API, database or sign-in.
 *
 * - every board section is drawn by its Club component, in the board's
 *   order, on the board's grounds (the ink for the batches, the green for
 *   the numbers);
 * - the week answers: a day and a class change the rows, Book goes to the
 *   booking page on that class;
 * - a coach under the pointer (desk) shows their words;
 * - a question opens and closes the one before it;
 * - nothing hides sideways, every control is a 44px target, and under
 *   reduced motion nothing moves.
 *
 * The render answers only where the renderer runs with
 * `TEMPLATE_RENDERS=on` (`pnpm --filter sites dev:templates`); the spec
 * skips elsewhere.
 */

// The renderer's own template-render host (`start:templates`).
const RENDER =
    "https://templates.saroh.app.localhost/template-renders/club/club";

const SECTIONS = [
    "Welcome",
    "First class",
    "Disciplines",
    "Timetable",
    "Batches",
    "Memberships",
    "Class packs",
    "Coaches",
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

test("Club draws its board's sections, and they answer", async ({
    page,
}, testInfo) => {
    const phone = testInfo.project.name.startsWith("phone");
    await page.goto(RENDER);
    await expect(page.locator('[data-site-dress="club"]')).toHaveCount(1);

    // Every section, its own component, in the board's order.
    const tops: number[] = [];
    for (const label of SECTIONS) {
        const section = page.locator(`section.cl[aria-label="${label}"]`);
        await expect(section, label).toHaveCount(1);
        tops.push((await section.boundingBox())?.y ?? -1);
    }
    expect([...tops].sort((a, b) => a - b)).toEqual(tops);

    // The board's grounds: the page, the paper, the ink, the green.
    const ground = (label: string) =>
        page
            .locator(`section.cl[aria-label="${label}"]`)
            .evaluate((el) => getComputedStyle(el).backgroundColor);
    const grounds = new Set([
        await ground("First class"),
        await ground("Disciplines"),
        await ground("Batches"),
        await ground("In numbers"),
    ]);
    expect(grounds.size).toBe(4);

    // The week: another day, then one class only.
    const week = page.locator('section[aria-label="Timetable"]');
    const rows = week.locator(".cl-trow");
    const first = await rows.first().innerText();
    const days = week.getByRole("group", { name: "Day" }).getByRole("button");
    await days.nth(1).click();
    await expect(rows.first()).not.toHaveText(first);
    await days.first().click();
    await week
        .getByRole("group", { name: "Class" })
        .getByRole("button", { name: "Reformer" })
        .click();
    await expect(rows).toHaveCount(1);
    await expect(
        rows.first().getByRole("link", { name: /^Book: Reformer/ }),
    ).toHaveAttribute("href", /\/book\?service=.*step=details/);

    // A coach under the pointer shows their words.
    if (!phone) {
        const coaches = page.locator('section[aria-label="Coaches"]');
        await coaches.locator(".cl-cn").nth(1).hover();
        await expect(coaches.locator("figcaption")).toContainText("Elliot");
    }

    // A question opens, and closes the one that was open.
    const faq = page.locator('section[aria-label="Questions"] details');
    await expect(faq.first()).toHaveAttribute("open", "");
    await faq.nth(1).locator("summary").click();
    await expect(faq.nth(1)).toHaveAttribute("open", "");
    await expect(faq.first()).not.toHaveAttribute("open", "");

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
        .locator("section.cl :is(a, button, summary)")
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
    const h1 = page.locator("section.cl-hero h1");
    await expect(h1).toBeVisible();
    expect(await h1.evaluate((el) => getComputedStyle(el).animationName)).toBe(
        "none",
    );
});
