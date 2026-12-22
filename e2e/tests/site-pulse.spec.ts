// @covers site:/template-renders pkg:site-blocks pkg:templates
import { expect, test } from "@playwright/test";

/**
 * Pulse draws its board's own sections (DEC-317, 22 Dec 2026), desk and
 * phone, on the renderer's template render: the Pulse template for its
 * sample business, whose data is the board's (`showcase/fixtures.ts`).
 * Read-only: no API, database or sign-in.
 *
 * - every board section is drawn by its Pulse component, in the board's
 *   order, each on the board's own ground;
 * - the week answers: a day tab and a class pill change the rows, Book
 *   goes to the booking page on that class;
 * - a coach's card opens their portrait;
 * - a question opens, and the one open before it closes;
 * - nothing hides sideways, every control is a 44px target, and under
 *   reduced motion nothing moves.
 *
 * The render answers only where the renderer runs with
 * `TEMPLATE_RENDERS=on` (`pnpm --filter sites dev:templates`); the spec
 * skips elsewhere.
 */

// The renderer's own template-render host (`start:templates`).
const RENDER =
    "https://templates.saroh.app.localhost/template-renders/pulse/pulse";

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

test("Pulse draws its board's sections, and they answer", async ({ page }) => {
    await page.goto(RENDER);
    await expect(page.locator('[data-site-dress="pulse"]')).toHaveCount(1);

    // Every section, its own component, in the board's order.
    const tops: number[] = [];
    for (const label of SECTIONS) {
        const section = page.locator(`section.pz[aria-label="${label}"]`);
        await expect(section, label).toHaveCount(1);
        tops.push((await section.boundingBox())?.y ?? -1);
    }
    expect([...tops].sort((a, b) => a - b)).toEqual(tops);

    // The board's grounds: white, ink, the deep ink, violet, pink.
    const ground = (label: string) =>
        page
            .locator(`section.pz[aria-label="${label}"]`)
            .evaluate((el) => getComputedStyle(el).backgroundColor);
    const grounds = await Promise.all(
        [
            "First class",
            "Disciplines",
            "Timetable",
            "Batches",
            "In numbers",
        ].map(ground),
    );
    expect(new Set(grounds).size).toBe(5);

    // The week: another day, then one class only.
    const week = page.locator('section[aria-label="Timetable"]');
    const rows = week.locator(".pz-row");
    const first = await rows.first().innerText();
    await week.getByRole("tab").nth(1).click();
    await expect(rows.first()).not.toHaveText(first);
    await week.getByRole("tab").first().click();
    await week.getByRole("button", { name: "Zumba Morning" }).click();
    await expect(rows).toHaveCount(1);
    await expect(
        rows.first().getByRole("link", { name: /^Book: Zumba Morning/ }),
    ).toHaveAttribute("href", /\/book\?service=.*step=details/);

    // A coach's card opens their portrait, and it closes.
    const coaches = page.locator('section[aria-label="Coaches"]');
    await coaches.locator("button.pz-coach").first().click();
    const portrait = page.getByRole("dialog");
    await expect(portrait).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(portrait).toBeHidden();

    // A question opens, and the one open before it closes.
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
        .locator("section.pz :is(a, button, summary)")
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
    const h1 = page.locator("section.pz-hero h1");
    await expect(h1).toBeVisible();
    expect(await h1.evaluate((el) => getComputedStyle(el).animationName)).toBe(
        "none",
    );
});
