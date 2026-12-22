// @covers site:/template-renders pkg:site-blocks pkg:templates
import { expect, test } from "@playwright/test";

/**
 * Ring draws its board (DEC-317, FD-VT-Ring-Desk/Phone), desk and phone,
 * on the renderer's template render: the Ring template for its sample
 * business, whose data is the board's (`showcase/fixtures.ts`).
 * Read-only: no API, database or sign-in.
 *
 * - its own header (the initial in a red disc, the menu, Sign in, the
 *   main button in the opening's words) and footer (Visit, Train and
 *   Account, the copyright line);
 * - every board section in the board's order, three coaches in a row;
 * - the week answers: a day, then a discipline, and Book opens that class;
 * - the strip of classes slides, stops under the pointer and stands still
 *   for a visitor who asked for less motion;
 * - on a phone: the menu opens as a sheet and the next class's bar stands
 *   once the opening's own button has scrolled away.
 *
 * The render answers only where the renderer runs with
 * `TEMPLATE_RENDERS=on` (`pnpm --filter sites dev:templates`); the spec
 * skips elsewhere.
 */

const RENDER =
    "https://templates.saroh.app.localhost/template-renders/ring/ring";

const SECTIONS = [
    "Welcome",
    "First class",
    "Disciplines",
    "Timetable",
    "Batches",
    "In numbers",
    "Memberships",
    "Class packs",
    "Coaches",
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

test("Ring draws its board's header, sections and footer, and they answer", async ({
    page,
}, testInfo) => {
    const phone = testInfo.project.name.startsWith("phone");
    await page.goto(RENDER);
    await expect(page.locator('[data-site-dress="ring"]')).toHaveCount(1);

    // The header: the initial in its disc, the name, Sign in.
    const header = page.locator("header.rg-hd");
    await expect(header.locator(".rg-hd-disc")).toHaveText("S");
    await expect(
        header.getByRole("link", { name: "Southpaw Boxing Co., home" }),
    ).toBeVisible();
    await expect(header.getByRole("button", { name: "Sign in" })).toBeVisible();
    if (phone) {
        // The menu is a sheet: the pages, then the main button.
        await header.getByRole("button", { name: "Menu" }).click();
        const sheet = page.getByRole("dialog");
        await expect(
            sheet.getByRole("link", { name: "Memberships" }),
        ).toBeVisible();
        await expect(
            sheet.getByRole("link", { name: "Book a free class" }),
        ).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(sheet).toHaveCount(0);
    } else {
        await expect(
            header.getByRole("link", { name: "Memberships" }),
        ).toBeVisible();
        await expect(
            header.getByRole("link", { name: "Book a free class" }),
        ).toBeVisible();
    }

    // Every section, in the board's order.
    const tops: number[] = [];
    for (const label of SECTIONS) {
        const section = page.locator(`section.rg[aria-label="${label}"]`);
        await expect(section, label).toHaveCount(1);
        tops.push((await section.boundingBox())?.y ?? -1);
    }
    expect([...tops].sort((a, b) => a - b)).toEqual(tops);
    await expect(
        page.locator('section[aria-label="Coaches"] .rg-slab'),
    ).toHaveCount(3);

    // The week: another day, then one discipline; Book opens that class.
    const week = page.locator('section[aria-label="Timetable"]');
    const rows = week.locator(".rg-row");
    const first = await rows.first().innerText();
    await week.getByRole("tab").nth(1).click();
    await expect(rows.first()).not.toHaveText(first);
    await week.getByRole("tab").first().click();
    await week.getByRole("button", { name: "Kickboxing" }).click();
    await expect(rows).toHaveCount(1);
    await week.getByRole("button", { name: "Fight fit" }).click();
    await expect(
        rows.first().getByRole("link", { name: /^Book: Fight fit/ }),
    ).toHaveAttribute("href", /\/book\?service=.*step=details/);

    // The strip slides on its own and stops under the pointer.
    const run = page.locator(".rg-strip .rg-strip-run").first();
    const state = () =>
        run.evaluate((el) => {
            const cs = getComputedStyle(el);
            return `${cs.animationName} ${cs.animationPlayState}`;
        });
    expect(await state()).toBe("rg-strip-slide running");
    if (!phone) {
        await page.locator(".rg-strip").hover();
        expect(await state()).toBe("rg-strip-slide paused");
    }
    // Its copy is not read out, and holds no link.
    const copy = page.locator(".rg-strip .rg-strip-run").nth(1);
    await expect(copy).toHaveAttribute("aria-hidden", "true");
    await expect(copy.locator("a")).toHaveCount(0);

    // The footer: Visit, Train, Account, and the copyright line.
    const footer = page.locator("footer.rg-foot");
    await expect(
        footer.getByRole("link", { name: "hello@example.com" }),
    ).toHaveAttribute("href", "mailto:hello@example.com");
    await expect(footer.getByRole("link", { name: "Timetable" })).toBeVisible();
    await expect(footer.getByRole("link", { name: "Sign in" })).toBeVisible();
    await expect(footer.getByRole("link", { name: "Instagram" })).toBeVisible();
    await expect(footer).toContainText("© 2026 Southpaw Boxing Co.");

    // On a phone the next class's bar stands once the opening has gone.
    const bar = page.locator(".rg-bar");
    if (phone) {
        await page
            .locator('section[aria-label="Timetable"]')
            .scrollIntoViewIfNeeded();
        await expect(bar.getByText(/^Next class · /)).toBeVisible();
        await expect(bar.getByRole("link", { name: "Book" })).toHaveAttribute(
            "href",
            /\/book\?/,
        );
    } else {
        await expect(bar).toBeHidden();
    }

    // Nothing hides sideways.
    expect(
        await page.evaluate(
            () =>
                document.documentElement.scrollWidth -
                document.documentElement.clientWidth,
        ),
    ).toBeLessThanOrEqual(0);

    // Reduced motion: the strip stands still, the headline is there at once.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    await expect(page.locator("section.rg-hero h1")).toBeVisible();
    expect(
        await page
            .locator(".rg-strip .rg-strip-run")
            .first()
            .evaluate((el) => getComputedStyle(el).animationName),
    ).toBe("none");
});
