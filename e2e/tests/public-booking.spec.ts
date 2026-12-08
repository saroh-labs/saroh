// @covers accounts:/login site:/book api:bookings api:site-accounts api:payments pkg:site-blocks
import type { Page, Request } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { useSession } from "../fixtures/sessions";
import { ignoreHTTPSErrors, urls } from "../playwright.config";
import {
    asNewVisitor,
    expectNoZoomOnFocus,
    pressOnAndBook,
    signInOnDetails,
    stepAction,
    stepOf,
} from "./site-codes";

/**
 * The customer's booking page on a merchant's site, end to end (U19):
 * pay at the desk — the booking lands in the team's calendar, paid at the
 * desk — and pay now, where the time is held while the customer pays and
 * nobody else can book it.
 *
 * Sign-in is always on (round-2 A9): every booking here gives a name and
 * a fresh email on Your details, and confirms it there with the code the
 * fake transport leaves in its outbox (`site-codes.ts`). Classic books in
 * board C's frame since the Classic switch (C3): one question a screen,
 * the step in the address, how to pay a step of its own after Your details. The booking is made by
 * the site's server with the session, so the tests find it by that email
 * in the team's calendar, and a pay-now hold by the token its payment and
 * its poll carry.
 *
 * It runs on Northwind Supply, the base seed's site (`northwind.<renderer>`),
 * not Pulse Fitness, which is kept camera-ready. Every booking it makes is
 * cancelled again at the end.
 *
 * What it cannot do is take real money: the seed's provider credentials are
 * placeholders, so the API cannot make a provider order, and the webhook that
 * confirms a paid hold is covered by the API's integration spec
 * (`public-booking.db.spec.ts`) — the same way the invoices e2e records the
 * money by hand. Pay now is followed as far as the hold: held, the time gone
 * for everyone else, and let go again. The checkout itself (E11) runs against
 * a fake provider: the handoff and Razorpay's script are stood in for in the
 * browser, and the hold reads confirmed once the fake window has paid.
 * A deposit (E8) runs the same way: staff set the service, found through
 * the API by its name, to take 50% for the one test, and put it back after.
 */

const ORG = "seed_org";
const SITE = (() => {
    const renderer = new URL(urls.RENDERER_URL);
    return `${renderer.protocol}//northwind.${renderer.host}`;
})();
const SERVICE = "Warehouse walkthrough";

async function signIn(page: Page) {
    await useSession(page);
}

/**
 * Open the page on the service and pick a free time: its label, and the
 * service's id (from the page's own read of its days).
 *
 * Every test here books at the same moment as the others, on both projects,
 * and a list of free times shrinks as they book: "the third free time" is a
 * different time a second later, so two tests picking by position took the
 * same one ("That time has just gone"). Each test has a DAY of its own
 * instead — `slot` (0–3, one per test) counted back from the furthest open
 * day, the phone's four before the desk's — and takes that day's first
 * time. The first open day is left to `site-sign-in.spec.ts`.
 */
async function pickTime(
    page: Page,
    slot: number,
): Promise<{ label: string; serviceId: string; daysUrl: string }> {
    const phone = test.info().project.name.startsWith("phone");
    const fromEnd = 1 + slot + (phone ? 4 : 0);
    await page.goto(`${SITE}/book`);
    await expect(
        page.getByRole("heading", { name: "What would you like to book?" }),
    ).toBeVisible();
    const daysRead = page.waitForRequest((r) =>
        /\/public\/sites\/[^/]+\/services\/[^/]+\/days$/.test(
            new URL(r.url()).pathname,
        ),
    );
    await page
        .getByRole("radio", { name: new RegExp(SERVICE) })
        .filter({ visible: true })
        .first()
        .click();
    const daysUrl = (await daysRead).url();
    // Choosing stays on What; the step's button moves on, past Who.
    await stepAction(page).click();
    await expect.poll(() => stepOf(page)).toMatch(/^(who|when)$/);
    if (stepOf(page) === "who") await stepAction(page).click();
    await expect.poll(() => stepOf(page)).toBe("when");
    const serviceId = new URL(daysUrl).pathname.split("/")[5] ?? "";
    const openDays = page.getByRole("radio", { name: /times? free/ });
    await expect(openDays.first()).toBeVisible({ timeout: 15_000 });
    const count = await openDays.count();
    // Nine open days: eight for these tests, the first for site sign-in.
    expect(count, "open days on the walkthrough").toBeGreaterThan(8);
    await openDays.nth(count - fromEnd).click();
    const times = page.locator('[role="radiogroup"] button[role="radio"]', {
        hasText: /^\d{1,2}:\d{2} [ap]m$/,
    });
    await expect(times.first()).toBeVisible({ timeout: 15_000 });
    const time = times.first();
    const label = (await time.innerText()).trim();
    await time.click();
    await expect(time).toHaveAttribute("aria-checked", "true");
    return { label, serviceId, daysUrl };
}

/**
 * Who they are, on Your details: a name and an email confirmed with a code
 * inside the step (A9). A phone is offered, and only offered (UX-049):
 * left empty, the booking goes on.
 */
async function details(page: Page) {
    await stepAction(page).click();
    await expect.poll(() => stepOf(page)).toBe("details");
    await expect(
        page.getByRole("heading", { name: "Your details" }),
    ).toBeVisible();
    const phone = page.getByLabel(/^Phone/).filter({ visible: true });
    await expect(phone).toHaveAccessibleName(/^Phone Optional/);
    // A phone doesn't zoom into the field, and offers the right keyboard.
    await expectNoZoomOnFocus(phone);
    await expect(phone).toHaveAttribute("inputmode", "tel");
}

/** Signs in with a code on Your details, then on to How would you like to pay?. */
async function signInToPay(page: Page, email: string) {
    await signInOnDetails(page, email, "Asha Rao");
    await stepAction(page).click();
    await expect.poll(() => stepOf(page)).toBe("pay");
    await expect(
        page.getByRole("heading", { name: "How would you like to pay?" }),
    ).toBeVisible();
}

/** Signs in on Your details and books, keeping the way to pay chosen (or `pay`). */
async function signInAndBook(page: Page, email: string, pay?: RegExp) {
    await signInOnDetails(page, email, "Asha Rao");
    await pressOnAndBook(page, pay);
}

/** The pay token a hold's payment is started with (E11). */
function payTokenOf(request: Request): string {
    return new URL(request.url()).pathname.split("/")[3] ?? "";
}

/** The server action's booking requests, as the page sent them. */
function watchBookings(page: Page): { pay: string; idempotencyKey: string }[] {
    const bodies: { pay: string; idempotencyKey: string }[] = [];
    page.on("request", (request) => {
        if (request.method() !== "POST" || !request.headers()["next-action"]) {
            return;
        }
        let args: unknown;
        try {
            args = request.postDataJSON();
        } catch {
            return;
        }
        const first = Array.isArray(args) ? (args[0] as unknown) : null;
        if (
            first &&
            typeof first === "object" &&
            "pay" in first &&
            "idempotencyKey" in first
        ) {
            bodies.push(first as { pay: string; idempotencyKey: string });
        }
    });
    return bodies;
}

interface CalendarBooking {
    id: string;
    bookerEmail: string | null;
    paidWith: string | null;
    status?: string;
}

/** Signed in as staff: the bookings the calendar holds for `email`. */
async function bookingsFor(
    page: Page,
    email: string,
): Promise<CalendarBooking[]> {
    const from = new Date(Date.now() - 86_400_000).toISOString();
    const to = new Date(Date.now() + 15 * 86_400_000).toISOString();
    const res = await page.request.get(
        `${urls.API_URL}/organizations/${ORG}/services/bookings?from=${from}&to=${to}`,
    );
    if (!res.ok()) return [];
    const calendar = (await res.json()) as {
        diaries: { bookings: CalendarBooking[] }[];
    };
    return calendar.diaries
        .flatMap((d) => d.bookings)
        .filter((b) => b.bookerEmail === email);
}

async function cancel(page: Page, id: string) {
    await page.request.delete(
        `${urls.API_URL}/organizations/${ORG}/services/bookings/${id}`,
        // The API refuses a write with no Origin (#50).
        { headers: { origin: urls.APP_URL } },
    );
}

test.describe("the booking page", () => {
    // Each test is a different customer, from an address of their own.
    test.beforeEach(({ page }) => asNewVisitor(page));

    test("a link to one service opens the page on it (?service=, read on the server)", async ({
        page,
    }) => {
        // The service's id, as the page itself reads its days.
        await page.goto(`${SITE}/book`);
        const daysRead = page.waitForRequest((r) =>
            /\/public\/sites\/[^/]+\/services\/[^/]+\/days$/.test(
                new URL(r.url()).pathname,
            ),
        );
        await page
            .getByRole("radio", { name: new RegExp(SERVICE) })
            .filter({ visible: true })
            .first()
            .click();
        const serviceId =
            new URL((await daysRead).url()).pathname.split("/")[5] ?? "";

        // A services list's Book (or "Choose a time") links here. The
        // middleware once dropped the query on its way to the page, and
        // the flow opened on no service at all.
        await page.goto(
            `${SITE}/book?service=${encodeURIComponent(serviceId)}`,
        );
        // Past What: the service is chosen, so it opens on Who or When.
        await expect.poll(() => stepOf(page)).toMatch(/^(who|when)$/);
        expect(new URL(page.url()).searchParams.get("service")).toBe(serviceId);
    });

    test("Your booking names the clinic's place, read on the server (E6)", async ({
        page,
    }, testInfo) => {
        // Board C (C3) keeps "Your booking" beside the steps on a desk only;
        // a phone shows the choices as chips.
        test.skip(
            testInfo.project.name.startsWith("phone"),
            "Your booking is the desk's card",
        );
        // Read only: Kavi Dental is a film set. The page reads the public
        // visit on the server; the check it ran came from a "use client"
        // module, so every page fell back to the business's name alone.
        const renderer = new URL(urls.RENDERER_URL);
        await page.goto(
            `${renderer.protocol}//kavi-dental.${renderer.host}/book`,
        );
        await page
            .getByRole("radiogroup", { name: "What would you like to book?" })
            .filter({ visible: true })
            .getByRole("radio")
            .first()
            .click();
        await expect(
            page
                .getByRole("complementary", { name: "Your booking" })
                .getByText(/12th Main, Indiranagar, Bengaluru/),
        ).toBeVisible();
    });

    test("pay at the desk: signed in at the last step, booked, and in the team's calendar as paid at the desk", async ({
        page,
    }, testInfo) => {
        test.setTimeout(120_000);
        const email = `desk-${testInfo.project.name}-${Date.now()}@example.in`;
        await pickTime(page, 0);

        // Days say what they are: how many are free, Full, Closed, or No
        // times (open, but nobody takes this service then: the first day is
        // today, and on a weekend that is what Northwind's says).
        await expect(
            page
                .getByRole("radiogroup", { name: "Day" })
                .getByRole("radio")
                .first(),
        ).toHaveAttribute(
            "aria-label",
            /: (\d+ times? free|full|closed|no times)$/,
        );

        await details(page);
        await signInAndBook(page, email, /Pay at the desk/);

        await expect(
            page.getByRole("heading", { name: "You're booked, Asha." }),
        ).toBeVisible({ timeout: 15_000 });
        await expect(
            page.getByText(/at the desk when you arrive/),
        ).toBeVisible();
        // What happens next: an email when the business's own provider
        // sends one, else where the booking is kept. One or the other.
        await expect(
            page.getByText(
                /^(We've emailed \S+@\S+\.|It's saved in your account\.)$/,
            ),
        ).toBeVisible();
        // Google Calendar, beside the calendar file.
        await expect(
            page.getByRole("link", { name: "Add to Google Calendar" }),
        ).toHaveAttribute(
            "href",
            /^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE/,
        );
        await expect(
            page.getByRole("button", { name: "Add to calendar" }),
        ).toBeVisible();
        // Saroh sends no message, so the page promises none.
        await expect(
            page.getByText(/on its way|we'll text|we'll email/i),
        ).toHaveCount(0);

        // The team's calendar has it, paid at the desk.
        await signIn(page);
        await expect
            .poll(
                async () =>
                    (await bookingsFor(page, email)).map((b) => b.paidWith),
                { timeout: 15_000 },
            )
            .toEqual(["DESK"]);
        for (const b of await bookingsFor(page, email))
            await cancel(page, b.id);
    });

    test("pay now: the time is held for the customer, and no one else can book it", async ({
        page,
        browser,
    }, testInfo) => {
        test.setTimeout(120_000);
        const email = `now-${testInfo.project.name}-${Date.now()}@example.in`;
        const { label, daysUrl } = await pickTime(page, 1);
        await details(page);
        await signInToPay(page, email);
        await expect(
            page.getByRole("radio", { name: /^Pay ₹\S+ now Online/ }),
        ).toHaveAttribute("aria-checked", "true");

        const intent = page.waitForRequest((r) =>
            r.url().includes("/payment-intent"),
        );
        const polled = page.waitForResponse(
            (r) =>
                r.url().includes("/public/services/holds/") &&
                r.request().method() === "GET",
        );
        await stepAction(page).click();
        const payToken = payTokenOf(await intent);
        const held = (await (await polled).json()) as {
            state: string;
            holdExpiresAt: string;
            booking: { startAt: string };
        };
        expect(held.state).toBe("HELD");
        expect(Date.parse(held.holdExpiresAt) - Date.now()).toBeLessThanOrEqual(
            15 * 60_000,
        );

        await expect(page.locator("[data-look-paying]")).toBeVisible();
        await expect(
            page.getByText(/holding it for you until \d{1,2}:\d{2} [ap]m/),
        ).toBeVisible();

        // Everyone else, meanwhile, is no longer offered that time.
        const other = await browser.newContext({ ignoreHTTPSErrors });
        const days = await other.request.get(daysUrl);
        const offered = (
            (await days.json()) as {
                days: { starts: { startAt: string }[] }[];
            }
        ).days.flatMap((d) => d.starts.map((s) => s.startAt));
        expect(offered).not.toContain(held.booking.startAt);
        const hold = await other.request.get(
            `${urls.API_URL}/public/services/holds/${payToken}`,
        );
        expect(((await hold.json()) as { state: string }).state).toBe("HELD");
        await other.close();

        // Let it go: back to choosing, and the hold reads released.
        await page.getByRole("button", { name: "Pick another time" }).click();
        // Choosing again: back on When, the service kept.
        await expect.poll(() => stepOf(page)).toBe("when");
        const after = await page.request.get(
            `${urls.API_URL}/public/services/holds/${payToken}`,
        );
        // Released: its token is cleared with its draft invoice, and the
        // time is offered again.
        expect(after.status()).toBe(404);
        expect(label).toMatch(/^\d{1,2}:\d{2} [ap]m$/);
        const again = await page.request.get(daysUrl);
        expect(
            (
                (await again.json()) as {
                    days: { starts: { startAt: string }[] }[];
                }
            ).days.flatMap((d) => d.starts.map((s) => s.startAt)),
        ).toContain(held.booking.startAt);
    });

    test("pay now falls back to the desk: a double tap makes one booking (#508)", async ({
        page,
    }, testInfo) => {
        test.setTimeout(120_000);
        const email = `fallback-${testInfo.project.name}-${Date.now()}@example.in`;
        // The payment cannot start, so the page offers the desk instead.
        await page.route("**/payment-intent", (route) =>
            route.fulfill({ status: 500, body: "{}" }),
        );
        const bookBodies = watchBookings(page);

        await pickTime(page, 2);
        await details(page);
        await signInAndBook(page, email, /^Pay ₹\S+ now/);

        const desk = page.getByRole("button", {
            name: "Pay at the desk instead",
        });
        await expect(desk).toBeVisible({ timeout: 15_000 });
        await desk.dblclick();
        await expect(
            page.getByRole("heading", { name: "You're booked, Asha." }),
        ).toBeVisible({ timeout: 15_000 });
        expect(bookBodies.filter((b) => b.pay === "NOW")).toHaveLength(1);
        expect(bookBodies.filter((b) => b.pay === "DESK")).toHaveLength(1);

        // One booking stands, paid at the desk; the let-go hold doesn't.
        await signIn(page);
        await expect
            .poll(
                async () =>
                    (await bookingsFor(page, email))
                        .filter((b) => b.paidWith === "DESK")
                        .map((b) => b.paidWith),
                { timeout: 15_000 },
            )
            .toEqual(["DESK"]);
        for (const b of await bookingsFor(page, email))
            await cancel(page, b.id);
    });

    test("pay now completes against a fake provider: the account's methods, then waiting on the payment until the hold is confirmed (E11)", async ({
        page,
        request,
    }, testInfo) => {
        test.setTimeout(120_000);
        const email = `paid-${testInfo.project.name}-${Date.now()}@example.in`;

        const provider = await fakeProvider(page, 150_000);

        await pickTime(page, 3);
        await details(page);
        const intent = page.waitForRequest((r) =>
            r.url().includes("/payment-intent"),
        );
        await signInAndBook(page, email, /^Pay ₹\S+ now/);
        const payToken = payTokenOf(await intent);

        // The window paid: waiting on it, and no way to let the hold go.
        await expect(
            page.getByRole("heading", {
                name: "Waiting for your payment to come through",
            }),
        ).toBeVisible();
        await expect(
            page.getByRole("button", { name: "Pick another time" }),
        ).toHaveCount(0);
        const opened = (await page.evaluate(
            () => (window as unknown as { __razorpay: unknown }).__razorpay,
        )) as {
            key: string;
            order_id: string;
            prefill: { email: string };
            config?: unknown;
        };
        expect(opened.key).toBe("rzp_test_e2e");
        expect(opened.order_id).toBe("order_e2e");
        // The account's verified email, not one typed on the page.
        expect(opened.prefill.email).toBe(email);
        // Saroh sets no methods: the window shows what the account has on
        // (DEC-059).
        expect(opened.config).toBeUndefined();

        provider.confirm();
        await expect(
            page.getByRole("heading", { name: "You're booked, Asha." }),
        ).toBeVisible({ timeout: 15_000 });
        await expect(page.getByText(/^Paid ₹.* online\.$/)).toBeVisible();

        // Nothing was paid for real: let the hold go.
        await request.post(
            `${urls.API_URL}/public/services/holds/${payToken}/release`,
        );
    });

    // @serial: the deposit is the service's own setting, and while it is on
    // no booking of the walkthrough anywhere offers Pay at the desk.
    test(
        "a deposit: paid online to hold the time, the rest at the visit, and never at the desk (E8)",
        {
            tag: "@serial",
        },
        async ({ page, browser, request }, testInfo) => {
            test.setTimeout(150_000);
            const email = `deposit-${testInfo.project.name}-${Date.now()}@example.in`;

            // Staff, in a context of their own: the service found through the
            // API by its name, and set to take a 50% deposit for this test.
            const staff = await browser.newContext({ ignoreHTTPSErrors });
            const desk = await staff.newPage();
            await signIn(desk);
            const services = (await (
                await desk.request.get(
                    `${urls.API_URL}/organizations/${ORG}/services`,
                )
            ).json()) as {
                id: string;
                name: string;
                priceCents: number | null;
                depositMode: string;
            }[];
            const walkthrough = services.find((s) => s.name === SERVICE);
            expect(walkthrough?.priceCents ?? 0).toBeGreaterThan(0);
            const serviceUrl = `${urls.API_URL}/organizations/${ORG}/services/${walkthrough?.id ?? ""}`;
            const setDeposit = (depositMode: string) =>
                desk.request.patch(serviceUrl, {
                    data: { depositMode },
                    // The API refuses a write with no Origin (#50).
                    headers: { origin: urls.APP_URL },
                });
            const was = walkthrough?.depositMode ?? "NONE";
            const set = await setDeposit("PERCENT_50");
            expect(set.ok()).toBe(true);
            const depositCents = (
                (await set.json()) as { depositCents: number }
            ).depositCents;
            expect(depositCents).toBe(
                Math.round((walkthrough?.priceCents ?? 0) / 2),
            );

            let payToken = "";
            try {
                const provider = await fakeProvider(page, depositCents);
                const bookBodies = watchBookings(page);
                await pickTime(page, 0);
                await details(page);
                await signInToPay(page, email);

                // The deposit first and chosen; the whole price the other way;
                // no desk.
                const paying = page
                    .getByRole("radiogroup", {
                        name: "How would you like to pay?",
                    })
                    .filter({ visible: true });
                const deposit = paying.getByRole("radio", {
                    name: /^Pay ₹[\d,]+ deposit now The rest \(₹[\d,]+\) at Northwind Supply\. Refunded if you cancel in time\./,
                });
                await expect(deposit).toHaveAttribute("aria-checked", "true");
                await expect(
                    paying.getByRole("radio", {
                        name: /^Pay the full ₹[\d,]+ now/,
                    }),
                ).toBeVisible();
                await expect(
                    paying.getByRole("radio", { name: /Pay at the desk/ }),
                ).toHaveCount(0);
                const part = /^Pay (₹[\d,]+) deposit now/.exec(
                    await deposit.innerText(),
                )?.[1];
                expect(part).toBeTruthy();

                const intent = page.waitForRequest((r) =>
                    r.url().includes("/payment-intent"),
                );
                await expect(stepAction(page)).toHaveText(
                    `Pay ${part ?? ""} and book`,
                );
                await stepAction(page).click();
                payToken = payTokenOf(await intent);
                expect(bookBodies.map((b) => b.pay)).toEqual(["DEPOSIT"]);

                // Only the deposit is asked for now, and a deposit is never
                // turned into a desk booking.
                await expect(page.locator("[data-look-paying]")).toContainText(
                    `· ${part ?? ""}`,
                );
                await expect(
                    page.getByRole("button", {
                        name: /^(Pay at the desk instead|Book it and pay later)$/,
                    }),
                ).toHaveCount(0);
                await expect(
                    page.getByRole("heading", {
                        name: "Waiting for your payment to come through",
                    }),
                ).toBeVisible();

                provider.confirm();
                await expect(
                    page.getByRole("heading", { name: "You're booked, Asha." }),
                ).toBeVisible({ timeout: 15_000 });
                await expect(
                    page.getByText(
                        new RegExp(
                            `^Paid a ${part} deposit\\. The rest \\(₹[\\d,]+\\) is paid at Northwind Supply\\.$`,
                        ),
                    ),
                ).toBeVisible();
            } finally {
                // Nothing was paid for real: let the hold go, and put the
                // service back as it was.
                if (payToken) {
                    await request.post(
                        `${urls.API_URL}/public/services/holds/${payToken}/release`,
                    );
                }
                await setDeposit(was);
                await staff.close();
            }
        },
    );
});

/**
 * The fake provider (E11): the API's handoff for the hold's invoice, and
 * Razorpay's script, whose window pays at once. `confirm` stands in for the
 * webhook: from then on the hold reads confirmed; until then the page asks
 * the real API.
 */
async function fakeProvider(
    page: Page,
    amountCents: number,
): Promise<{ confirm: () => void }> {
    await page.route("**/payment-intent", (route) =>
        route.fulfill({
            status: 201,
            contentType: "application/json",
            body: JSON.stringify({
                paymentIntentId: "pi_e2e",
                provider: "RAZORPAY",
                providerIntentId: "order_e2e",
                amountCents,
                currency: "INR",
                publicKey: "rzp_test_e2e",
                clientParams: { razorpayOrderId: "order_e2e" },
            }),
        }),
    );
    await page.route("https://checkout.razorpay.com/v1/checkout.js", (route) =>
        route.fulfill({
            contentType: "application/javascript",
            body: `window.Razorpay = function (options) {
                window.__razorpay = JSON.parse(JSON.stringify(options));
                return {
                    open: function () {
                        setTimeout(function () {
                            options.handler({ razorpay_payment_id: "pay_e2e", razorpay_order_id: options.order_id });
                        }, 300);
                    },
                    close: function () {},
                    on: function () {},
                };
            };`,
        }),
    );
    let confirmed = false;
    await page.route("**/public/services/holds/*", (route) =>
        confirmed && route.request().method() === "GET"
            ? route.fulfill({
                  contentType: "application/json",
                  body: JSON.stringify({
                      state: "CONFIRMED",
                      holdExpiresAt: null,
                  }),
              })
            : route.continue(),
    );
    return {
        confirm: () => {
            confirmed = true;
        },
    };
}
