import type { RenderedBooking } from "@saroh/block-contract";
import { BLOCK_META } from "@saroh/block-contract";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import BookingSection from "./booking";
import { dayWord } from "./booking-layout";

/*
 * The 5 Dec booking layouts (U6): each reads the booking page's own days
 * and hands off to /book with the service, and the day and time where it
 * picks them. None books or takes payment in the block.
 */

const start = (startAt: string, placesLeft: number | null = null) => ({
    startAt,
    endAt: startAt.replace(":00:00Z", ":45:00Z"),
    staffId: null,
    staffName: null,
    placesLeft,
});

/** Four days: open with times, closed, full (open, all taken), not offered. */
const WEEK = {
    timezone: "UTC",
    kind: "one",
    capacity: 1,
    staff: [],
    days: [
        {
            date: "2026-12-05",
            open: true,
            closed: false,
            starts: [
                start("2026-12-05T10:00:00Z"),
                start("2026-12-05T16:00:00Z"),
            ],
        },
        { date: "2026-12-06", open: false, closed: true, starts: [] },
        { date: "2026-12-07", open: true, closed: false, starts: [] },
        { date: "2026-12-08", open: false, closed: false, starts: [] },
    ],
};

const realFetch = globalThis.fetch;
afterEach(() => {
    globalThis.fetch = realFetch;
});

/** A fetch's address, as text. */
const href = (url: RequestInfo | URL): string =>
    typeof url === "string" ? url : url instanceof URL ? url.href : url.url;

/** The booked service, as the public services read answers. */
const SERVICE = {
    id: "fixture-service",
    name: "Tasting flight",
    description: null,
    durationMinutes: 45,
    priceCents: 90000,
    currency: "INR",
};

async function draw(variant: string, body: unknown = WEEK, status = 200) {
    globalThis.fetch = vi.fn((url: RequestInfo | URL) =>
        Promise.resolve(
            href(url).includes("/services?ids=")
                ? new Response(JSON.stringify([SERVICE]), {
                      headers: { "content-type": "application/json" },
                  })
                : new Response(JSON.stringify(body), {
                      status,
                      headers: { "content-type": "application/json" },
                  }),
        ),
    );
    const content = (BLOCK_META.booking.fixtures as Record<string, unknown>)[
        variant
    ] as RenderedBooking;
    const view = render(
        <BookingSection
            siteId="site_1"
            bookHref="/book"
            content={content}
            reach={{ phone: "+441134960000", whatsapp: null, email: null }}
        />,
    );
    await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
    });
    return view;
}

describe("booking layouts (U6)", () => {
    it("says Closed, Full and No times as the booking page does", () => {
        expect(dayWord({ date: "x", closed: true, starts: [] })).toBe("Closed");
        expect(
            dayWord({ date: "x", closed: false, full: true, starts: [] }),
        ).toBe("Full");
        // A read that cannot tell (samples, an older API): never a guess.
        expect(dayWord({ date: "x", closed: false, starts: [] })).toBe(
            "No times",
        );
    });

    it("picker: a picked time opens /book at that service, day and time", async () => {
        await draw("picker");
        expect(
            screen.getByLabelText(/Sunday 6 Dec, Closed/),
        ).toBeInTheDocument();
        expect(screen.getByLabelText(/Monday 7 Dec, Full/)).toBeInTheDocument();
        expect(
            screen.getByLabelText(/Tuesday 8 Dec, No times/),
        ).toBeInTheDocument();
        const next = screen.getByText("Next: your details").closest("a");
        // Waits for a time.
        expect(next?.getAttribute("href")).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "4:00 pm" }));
        const href = next?.getAttribute("href") ?? "";
        expect(href).toContain("/book?service=fixture-service");
        expect(href).toContain("date=2026-12-05");
        expect(href).toContain("start=16%3A00");
        expect(document.body.textContent).not.toMatch(/pay/i);
    });

    it("month strip: tiles say how many times, and each time links in", async () => {
        await draw("monthStrip");
        expect(screen.getByRole("button", { name: /2 times/ })).toHaveAttribute(
            "aria-pressed",
            "true",
        );
        const time = screen.getByRole("link", { name: /at 10:00 am, open/ });
        expect(time.getAttribute("href")).toContain("date=2026-12-05");
        expect(screen.getByText("Morning")).toBeInTheDocument();
        expect(screen.getByText("Afternoon")).toBeInTheDocument();
    });

    it("month strip: the service's length and price, the month and span, tiles one size", async () => {
        await draw("monthStrip");
        const meta = document.querySelector("[data-booking-meta]");
        expect(meta?.textContent).toContain("45 min");
        expect(meta?.textContent).toContain("900");
        expect(
            document.querySelector("[data-booking-range]")?.textContent,
        ).toBe("December 2026, next two weeks");
        // A tile never stretches to fill the row when few days are open.
        const tile = screen.getByRole("button", { name: /2 times/ });
        expect(tile.className).toContain("w-[76px]");
        expect(tile.className).not.toContain("flex-1");
    });

    it("photo: the service's length and price under the heading", async () => {
        await draw("photo");
        expect(
            document.querySelector("[data-booking-meta]")?.textContent,
        ).toContain("45 min");
    });

    it("picker and one line read no service", async () => {
        await draw("picker");
        const urls = vi
            .mocked(globalThis.fetch)
            .mock.calls.map(([url]) => href(url));
        expect(urls.some((u) => u.includes("/services?ids="))).toBe(false);
        expect(document.querySelector("[data-booking-meta]")).toBeNull();
    });

    it("one line and photo: the soonest time, Book at it", async () => {
        await draw("oneLine");
        expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(
            "Next open: today at 10:00 am",
        );
        expect(
            screen.getByRole("link", { name: "Book today at 10:00 am" }),
        ).toHaveAttribute(
            "href",
            "/book?service=fixture-service&date=2026-12-05&start=10%3A00",
        );
    });

    it("photo: no photo draws the panel alone, and no owner note for a customer", async () => {
        await draw("photo");
        expect(
            screen.getByText(/Next open today at 10:00 am/),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "Other times" }),
        ).toHaveAttribute("href", "/book?service=fixture-service");
        expect(document.querySelector("[data-owner-photo-note]")).toBeNull();
    });

    it("booking off: says so, hides Book, offers a call", async () => {
        await draw("oneLine", {}, 410);
        expect(
            screen.getByText("Online booking is closed right now"),
        ).toBeInTheDocument();
        expect(screen.queryByText(/^Book /)).toBeNull();
        expect(screen.getByRole("link", { name: /Call/ })).toHaveAttribute(
            "href",
            "tel:+441134960000",
        );
    });
});
