// @covers site:/template-renders pkg:site-blocks pkg:templates
import { expect, test } from "@playwright/test";

/**
 * Club draws its board's own sections (DEC-317, 22 Dec 2026), desk and
 * phone, on the renderer's template render: the Club template for its
 * sample business, whose data is the board's (`showcase/fixtures.ts`).
 * Read-only: no API, database or sign-in.
 *
 * - every board section is Club's own component (`looks/club`), in the
 *   board's order, on the board's grounds (the ink for the batches, the
 *   green for the numbers);
 * - the week is the board's table: a header row, a day and a discipline
 *   change the rows, Book goes to the booking page on that class;
 * - the chrome is the board's: the footer's four columns and its
 *   copyright line, and on a phone Sign in in the header, the menu on the
 *   ink and the bar with the next class beside Book;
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

    // The week: the board's table, another day, then one discipline only.
    const week = page.locator('section[aria-label="Timetable"]');
    const rows = week.locator(".cl-trow");
    if (!phone) {
        await expect(week.locator(".cl-rowhead")).toContainText("Places");
    }
    const days = week.getByRole("group", { name: "Day" }).getByRole("button");
    await expect(days.first()).toHaveText(/^Today /);
    const first = await rows.first().innerText();
    await days.nth(1).click();
    await expect(rows.first()).not.toHaveText(first);
    await days.first().click();
    await week.getByRole("button", { name: "Recovery", exact: true }).click();
    await expect(rows).toHaveCount(1);
    await expect(
        rows.first().getByRole("link", { name: /^Book: Contrast Therapy/ }),
    ).toHaveAttribute("href", /\/book\?service=.*step=details/);

    // The memberships: the business's pick on the green, what each
    // includes ticked off, and the billing switch beside the heading.
    const plans = page.locator('section[aria-label="Memberships"]');
    await expect(plans.locator(".cl-pcard.cl-hi")).toContainText("Most chosen");
    await plans.getByRole("button", { name: "Quarterly" }).click();
    await expect(plans.locator(".cl-pcard")).toHaveCount(3);

    // The gallery opens on every photo.
    await page.getByRole("button", { name: "All photos" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");

    // The footer: the board's columns and its copyright line.
    const footer = page.locator('[data-site-look-footer="club"]');
    for (const column of ["Visit", "Hours", "Follow", "Members"]) {
        await expect(
            footer.locator(".cl-foot-h", { hasText: column }),
        ).toHaveCount(1);
    }
    await expect(footer).toContainText("Mon to Fri 5:30 am to 11 pm");
    await expect(footer.locator(".cl-foot-end")).toContainText(/© \d{4} /);

    if (phone) {
        // Sign in stays in the header's row; the menu opens on the ink.
        const header = page.locator("[data-site-header]");
        await expect(
            header.getByRole("button", { name: "Sign in" }),
        ).toBeVisible();
        await header.locator("[data-site-menu-button]").click();
        const menu = page.locator("[data-site-menu-panel]");
        await expect(
            menu.getByRole("link", { name: "Membership" }),
        ).toBeVisible();
        await menu.getByRole("button", { name: "Close menu" }).click();
        // The bar: the next class beside Book, once the opening's own
        // button has scrolled away.
        await week.scrollIntoViewIfNeeded();
        const bar = page.locator(".cl-bar");
        await expect(bar).toContainText("First visit free");
        await expect(bar.getByRole("link", { name: "Book" })).toBeVisible();
    }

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
