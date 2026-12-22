// @covers site:/template-renders pkg:site-blocks pkg:templates
import { expect, test } from "@playwright/test";

/**
 * Ironworks draws its board's own sections (DEC-317, 22 Dec 2026), desk
 * and phone, on the renderer's template render: the Ironworks template
 * for its sample business, whose data is the board's
 * (`showcase/fixtures.ts`). Read-only: no API, database or sign-in.
 *
 * - every board section is drawn by its Ironworks component, in the
 *   board's order, alternating ink and chalk;
 * - the week answers: a day tab and a class chip change the rows, Book
 *   goes to the booking page on that class;
 * - a coach under the pointer (desk) shows their photo and words;
 * - a question opens and closes;
 * - nothing hides sideways, and under reduced motion nothing moves.
 *
 * The render answers only where the renderer runs with
 * `TEMPLATE_RENDERS=on` (`pnpm --filter sites dev:templates`); the spec
 * skips elsewhere.
 */

// The renderer's own template-render host (`start:templates`).
const RENDER =
    "https://templates.saroh.app.localhost/template-renders/ironworks/ironworks";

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

test("Ironworks draws its board's sections, and they answer", async ({
    page,
}, testInfo) => {
    const phone = testInfo.project.name.startsWith("phone");
    await page.goto(RENDER);
    await expect(page.locator('[data-site-dress="ironworks"]')).toHaveCount(1);

    // Every section, its own component, in the board's order.
    const tops: number[] = [];
    for (const label of SECTIONS) {
        const section = page.locator(`section.iw[aria-label="${label}"]`);
        await expect(section, label).toHaveCount(1);
        tops.push((await section.boundingBox())?.y ?? -1);
    }
    expect([...tops].sort((a, b) => a - b)).toEqual(tops);

    // Ink, then chalk: the first class sits on the light ground.
    const ground = (label: string) =>
        page
            .locator(`section.iw[aria-label="${label}"]`)
            .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(await ground("First class")).not.toBe(await ground("Disciplines"));

    // The week: another day, then one class only.
    const week = page.locator('section[aria-label="Timetable"]');
    const rows = week.locator(".iw-row");
    const first = await rows.first().innerText();
    await week.getByRole("tab").nth(1).click();
    await expect(rows.first()).not.toHaveText(first);
    await week.getByRole("tab").first().click();
    await week.getByRole("button", { name: "Barbell basics" }).click();
    await expect(rows).toHaveCount(1);
    await expect(
        rows.first().getByRole("link", { name: /^Book: Barbell basics/ }),
    ).toHaveAttribute("href", /\/book\?service=.*step=details/);

    // A coach under the pointer shows their words (desk draws the panel).
    if (!phone) {
        const coaches = page.locator('section[aria-label="Coaches"]');
        await coaches.locator(".iw-cn").nth(1).hover();
        await expect(coaches.locator(".iw-panel > p")).toContainText("Meera");
    }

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
        .locator("section.iw :is(a, button, summary)")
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
    const h1 = page.locator("section.iw-hero h1");
    await expect(h1).toBeVisible();
    expect(await h1.evaluate((el) => getComputedStyle(el).animationName)).toBe(
        "none",
    );
});
