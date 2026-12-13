import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

/**
 * Signing in on a merchant's site from a browser test (round-2 plan A, A9).
 *
 * The stack under test has no SMTP, so the API's fake code transport leaves
 * each code in the system temp directory, one file per address
 * (`apps/api.saroh.in/src/common/site-code-outbox.ts`; keep the two in
 * step). That only works with the API on the same machine as the browser —
 * portless locally, one runner in CI.
 */

function outboxPath(email: string): string {
    return path.join(
        tmpdir(),
        "saroh-site-codes",
        encodeURIComponent(email.trim().toLowerCase()),
    );
}

/** The code waiting for an address now, if any: pass it to `readSiteCode` as `previous` to wait for a newer one. */
export function lastCode(email: string): string | null {
    try {
        const code = readFileSync(outboxPath(email), "utf8").trim();
        return /^\d{6}$/.test(code) ? code : null;
    } catch {
        return null;
    }
}

/** Where this worker's addresses start, so back-to-back runs rarely share one. */
let visitors = Math.floor(Math.random() * 254);

/**
 * Stand in for a different customer on a merchant's site: a visitor address
 * of their own (198.18.0.0/15, the benchmarking range: one per call, and a
 * third octet per worker process, so two tests never share one).
 *
 * Off the platform every visitor reaches the API as the loopback address
 * (`visitorAddress`, `apps/saroh.app/lib/site-relay.ts`), so one run's
 * customers would share the public booking limit (5 a minute for a service,
 * per address) and the sign-in code limits, and the sixth booking of a run
 * would be refused as "a lot of tries at once". Each test here is a new
 * customer with a new email; this gives them a new address too, in the one
 * header the renderer reads (`cf-connecting-ip`), the way Cloudflare's edge
 * would. The limits themselves are the API's unit tests'.
 */
export async function asNewVisitor(page: Page): Promise<void> {
    visitors += 1;
    // workerIndex, not parallelIndex: a worker restarted after a failure
    // gets a new index, so its counter starting again never reuses an
    // address a dead worker already spent on the payment limit.
    const w = test.info().workerIndex % 512;
    const address = `198.${18 + (w >> 8)}.${w & 255}.${(visitors % 254) + 1}`;
    // x-forwarded-for too: the booking page calls the API straight from the
    // browser (a payment start, 10 per caller per ten minutes), and the API
    // reads the caller from it behind a trusted local proxy.
    await page.setExtraHTTPHeaders({
        "cf-connecting-ip": address,
        "x-forwarded-for": address,
    });
}

/** The code the API just sent to `email`. */
export async function readSiteCode(
    email: string,
    previous: string | null = null,
): Promise<string> {
    let code: string | null = null;
    await expect
        .poll(
            () => {
                code = lastCode(email);
                return code !== null && code !== previous;
            },
            { timeout: 15_000 },
        )
        .toBe(true);
    return code as unknown as string;
}

/**
 * A field a phone won't zoom into: iOS Safari zooms the page when a field
 * set under 16px takes focus, and leaves it zoomed. The size the browser
 * computed, polled so a slow first paint waits.
 */
export async function expectNoZoomOnFocus(field: Locator): Promise<void> {
    await expect
        .poll(() =>
            field.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
        )
        .toBeGreaterThanOrEqual(16);
}

/**
 * With the sign-in sheet open: ask for a code for `email`, and type it.
 * The sheet checks the code as its sixth digit lands, so there is no
 * button to press: it closes by itself once signed in.
 */
export async function signInOnSheet(
    page: Page,
    email: string,
    /** The name a new customer gives when asked; none closes the question. */
    name?: string,
): Promise<void> {
    const sheet = page.getByRole("dialog");
    await expect(sheet).toBeVisible();
    const before = lastCode(email);
    await expectNoZoomOnFocus(sheet.getByLabel("Email"));
    await sheet.getByLabel("Email").fill(email);
    await sheet.getByRole("button", { name: "Send code" }).click();
    const code = await readSiteCode(email, before);
    const field = sheet.getByLabel("Code");
    // A phone's keyboard for it, and the code offered from the message.
    await expect(field).toHaveAttribute("inputmode", "numeric");
    await expect(field).toHaveAttribute("autocomplete", "one-time-code");
    await expectNoZoomOnFocus(field);
    await field.fill(code);
    // A new customer is asked their name once, on every page but the
    // booking page, which asks it in Your details: the sign-in closes and
    // the site asks in a sheet of its own. Closed without one they are
    // signed in all the same, with no name, as these tests began.
    await answerNameAsk(page, name);
}

/**
 * The name question after a first sign-in, if it comes: given, or closed.
 * It may open a moment after the sign-in goes, so a sheet's absence is
 * believed only once it has lasted.
 */
async function answerNameAsk(page: Page, name?: string): Promise<void> {
    const sheet = page.getByRole("dialog");
    const nameField = sheet.getByLabel("Your name");
    let quiet = 0;
    await expect
        .poll(
            async () => {
                if (await nameField.isVisible()) return true;
                quiet = (await sheet.isHidden()) ? quiet + 1 : 0;
                return quiet >= 4;
            },
            { timeout: 15_000, intervals: [150] },
        )
        .toBe(true);
    if (!(await nameField.isVisible())) return;
    if (name) {
        await expectNoZoomOnFocus(nameField);
        await nameField.fill(name);
        await sheet.getByRole("button", { name: "Save and continue" }).click();
    } else {
        await sheet.getByRole("button", { name: "Close" }).click();
    }
    await expect(sheet).toBeHidden({ timeout: 15_000 });
}

/**
 * The name the site asks a new customer for after a look's inline sign-in,
 * on the account's sign-in page and the checkout: given, then saved.
 */
export async function giveNameInline(
    scope: Page | Locator,
    name: string,
): Promise<void> {
    const page = "page" in scope ? scope.page() : scope;
    const sheet = page.getByRole("dialog");
    const field = sheet.getByLabel("Your name");
    await expect(field).toBeVisible({ timeout: 15_000 });
    await field.fill(name);
    await sheet.getByRole("button", { name: "Save and continue" }).click();
    await expect(sheet).toBeHidden({ timeout: 15_000 });
}

/**
 * On `/checkout` (DEC-289), signed out: type `email` in Your details, then
 * the code sent to it, inside the page, until it says who is ordering.
 */
export async function signInOnCheckout(
    page: Page,
    email: string,
): Promise<void> {
    const before = lastCode(email);
    const emailField = page.getByLabel("Email");
    await expectNoZoomOnFocus(emailField);
    await emailField.fill(email);
    await emailField.press("Tab");
    const code = await readSiteCode(email, before);
    // Exactly: a phone's "Country code" is a label too.
    const codeField = page.getByLabel("Code", { exact: true });
    await expect(codeField).toHaveAttribute("autocomplete", "one-time-code");
    await codeField.fill(code);
    await expect(page.getByText(/^Ordering as/)).toBeVisible({
        timeout: 15_000,
    });
}

/** The booking page's step, as its address says it. */
export const stepOf = (page: Page): string | null =>
    new URL(page.url()).searchParams.get("step");

/**
 * The booking step's one filled button, as a visitor at this width sees it
 * (board C, every site since the Classic switch C3): "Continue · ₹500",
 * then the final press ("Confirm booking", "Pay ₹500 and book", "Join the
 * waitlist").
 */
export const stepAction = (page: Page): Locator =>
    page.locator("[data-booking-action]").filter({ visible: true }).first();

/** The step button's last press: it books, holds or joins. */
const FINAL_PRESS = /^(Confirm booking|Pay .+ and book|Join the waitlist)$/;

/**
 * With a time chosen, press the step's button on (When, Your details, How
 * would you like to pay?) until its last press, and press that. On the pay
 * step, picks the way `pay` names first; else the way already chosen
 * stays. Signed in, or Your details stops it.
 */
export async function pressOnAndBook(page: Page, pay?: RegExp): Promise<void> {
    for (let left = 4; left > 0; left--) {
        const action = stepAction(page);
        await expect(action).toBeVisible({ timeout: 15_000 });
        if (pay && stepOf(page) === "pay") {
            await page
                .getByRole("radio", { name: pay })
                .filter({ visible: true })
                .first()
                .click();
        }
        const label = (await action.innerText()).trim();
        if (FINAL_PRESS.test(label)) {
            await action.click();
            return;
        }
        const before = stepOf(page);
        await action.click();
        await expect.poll(() => stepOf(page)).not.toBe(before);
    }
    throw new Error("the booking's step button never came to its last press");
}

/**
 * On Your details, signed out: the name, then the email; leaving the email
 * sends the code, typed in the field that opens under it, until the page
 * says "Booking as" (A9, the code inside the step).
 */
export async function signInOnDetails(
    page: Page,
    email: string,
    name?: string,
): Promise<void> {
    await expect(
        page.getByRole("heading", { name: "Your details" }),
    ).toBeVisible({ timeout: 15_000 });
    if (name) await page.getByLabel("Your name").fill(name);
    const before = lastCode(email);
    const emailField = page.getByLabel("Email", { exact: true });
    await expectNoZoomOnFocus(emailField);
    await emailField.fill(email);
    await emailField.press("Tab");
    const code = await readSiteCode(email, before);
    // Exactly: the phone's "Country code" is a label too.
    const codeField = page.getByLabel("Code", { exact: true });
    await expect(codeField).toHaveAttribute("autocomplete", "one-time-code");
    await expectNoZoomOnFocus(codeField);
    await codeField.fill(code);
    await expect(
        page.getByText(/^Booking as /).filter({ visible: true }),
    ).toBeVisible({ timeout: 15_000 });
}

/**
 * On Your details, signed in with a new account: it has no name yet, so
 * the page asks for one ("Your name"), keeping everything chosen. Gives it
 * and presses on to book (`pressOnAndBook`), picking `pay` on the pay step.
 */
export async function nameThenBook(
    page: Page,
    name: string,
    pay?: RegExp,
): Promise<void> {
    const field = page.getByLabel("Your name");
    await expect(field).toBeVisible({ timeout: 15_000 });
    await expectNoZoomOnFocus(field);
    await field.fill(name);
    await pressOnAndBook(page, pay);
}

/**
 * After the booking's last press: wait until `done` shows, and when the
 * time went to another test meanwhile ("That time is fully booked", or the
 * busy-moment refusal), take the next free time and press on again, as
 * `bookOwn` tries the free times in order until one is its own (the
 * browser-tests skill: times are claimed, not assumed; review #41). A time
 * gone puts the page back on When; signed in at the last step, the page
 * picks the next free time itself (A9); otherwise the last free time on
 * the day is chosen.
 */
export async function bookUntilOurs(
    page: Page,
    done: Locator,
    tries = 4,
): Promise<void> {
    const gone = page
        .getByRole("alert")
        .filter({ hasText: /fully booked|has gone|booking right now/i });
    const times = page.locator('[role="radiogroup"] button[role="radio"]', {
        hasText: /^\d{1,2}:\d{2} [ap]m/,
    });
    for (let left = tries; ; left--) {
        await expect(done.or(gone).first()).toBeVisible({ timeout: 30_000 });
        if (await done.first().isVisible()) return;
        expect(left, "a free time that stayed free").toBeGreaterThan(0);
        // Picked for them already, the step's button can go on; else a
        // day's times are picked from, once a day is pressed.
        if ((await stepAction(page).count()) === 0) {
            const days = page.getByRole("radiogroup", { name: "Day" });
            if ((await days.count()) > 0) {
                await days
                    .getByRole("radio", { name: /times? free/ })
                    .first()
                    .click();
            }
            await times.last().click();
        }
        await pressOnAndBook(page);
    }
}
