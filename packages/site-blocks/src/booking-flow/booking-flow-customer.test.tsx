import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { AccountEntry } from "../account/account-entry";
import type { SignedInCustomer } from "../account/api";
import type { SignedInBookRequest } from "./api";
import { resultOf } from "./api";
import {
    BOOKING_DRAFT_MS,
    draftSearch,
    parseBookingDraft,
} from "./booking-draft";
import type { BookingAccount } from "./booking-flow";
import BookingFlow, { accountPhone } from "./booking-flow";
import type { BookingPageData } from "./model";
import { googleCalendarHref, isBookResult, laterSkip } from "./model";

/**
 * The booking page for a customer coming back: what the page already knows
 * about them is there, and nothing they chose is asked for twice.
 */

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
    usePathname: () => "/book",
}));

const API = "https://api.test";

const PAGE: BookingPageData = {
    businessName: "Pulse Fitness",
    open: true,
    timezone: "Asia/Kolkata",
    payOnline: false,
    rules: {
        bookAheadDays: 21,
        latestBookingMinutes: 120,
        freeCancelHours: 12,
    },
    services: [
        {
            id: "svc_pt",
            name: "Personal training",
            description: null,
            durationMinutes: 60,
            kind: "one",
            capacity: 1,
            priceCents: 120_000,
            currency: "INR",
            online: false,
            staff: ["Karan Mehta"],
        },
    ],
};

const ONE_DAYS = {
    timezone: "Asia/Kolkata",
    kind: "one",
    capacity: 1,
    days: [
        {
            date: "2026-09-20",
            open: true,
            starts: [
                {
                    startAt: "2026-09-20T01:30:00.000Z",
                    endAt: "2026-09-20T02:30:00.000Z",
                    staffId: "staff_karan",
                    staffName: "Karan Mehta",
                    placesLeft: null,
                },
            ],
        },
    ],
};

const ASHA: SignedInCustomer = {
    email: "asha@example.com",
    name: "Asha Rao",
    phone: "+91 98450 12345",
};

function account(over: Partial<BookingAccount> = {}): BookingAccount {
    return {
        customer: ASHA,
        options: {
            businessName: "Pulse Fitness",
            phone: null,
            challenge: { required: false, siteKey: null },
        },
        signIn: {
            requestCode: vi.fn(() =>
                Promise.resolve({ ok: true as const, resendAfterSeconds: 30 }),
            ),
            verifyCode: vi.fn(() =>
                Promise.resolve({ ok: true as const, customer: ASHA }),
            ),
        },
        book: async ({ serviceId, ...rest }: SignedInBookRequest) => {
            const res = await fetch(
                `${API}/signed-in/services/${serviceId}/book`,
                {
                    method: "POST",
                    body: JSON.stringify({ serviceId, ...rest }),
                },
            );
            const body: unknown = await res.json().catch(() => null);
            return resultOf(res.status, body, isBookResult);
        },
        signOut: vi.fn(() => Promise.resolve({ ok: true })),
        ...over,
    };
}

function json(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
    });
}

function serve(handler: (url: string) => Response) {
    globalThis.fetch = vi.fn((input: string) =>
        Promise.resolve(handler(input)),
    ) as unknown as typeof fetch;
}

const realFetch = globalThis.fetch;
beforeEach(() => {
    window.sessionStorage.clear();
    window.matchMedia = vi.fn(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
    globalThis.fetch = realFetch;
});

describe("the phone on the booking page, for a signed-in customer", () => {
    it("is left empty when the account has none, or one the booking wouldn't take", () => {
        expect(accountPhone(null)).toBe("");
        expect(accountPhone({ email: "a@example.com", name: null })).toBe("");
        expect(
            accountPhone({
                email: "a@example.com",
                name: null,
                phone: "080 4099 2210 ext 4",
            }),
        ).toBe("");
        expect(
            accountPhone({
                email: "a@example.com",
                name: null,
                phone: " 98450 12345 ",
            }),
        ).toBe("98450 12345");
    });
});

describe("the booking page on a phone", () => {
    it("asks no script how wide the screen is", () => {
        for (const file of ["look-flow.tsx", "flow-helpers.ts"]) {
            const source = readFileSync(join(__dirname, file), "utf8");
            expect(source).not.toMatch(/matchMedia|usePhone|innerWidth/);
        }
    });
});

describe("choosing on the booking page", () => {
    it("shows the chosen service's description", () => {
        serve(() => json(ONE_DAYS));
        const page = {
            ...PAGE,
            services: [
                {
                    ...PAGE.services[0],
                    description: "One hour, one to one. Bring trainers.",
                },
            ],
        };
        render(
            <BookingFlow
                siteId="site_1"
                page={page}
                apiUrl={API}
                account={account()}
            />,
        );
        expect(screen.queryByText(/Bring trainers/)).toBeNull();
        fireEvent.click(
            screen.getByRole("radio", { name: /Personal training/ }),
        );
        expect(
            screen.getByText("One hour, one to one. Bring trainers."),
        ).toBeVisible();
    });

    it("goes as far ahead as the business books, and twelve weeks at most", () => {
        expect(laterSkip(0, 21)).toBe(14);
        expect(laterSkip(14, 21)).toBeNull();
        expect(laterSkip(0, 7)).toBeNull();
        expect(laterSkip(56, null)).toBe(70);
        expect(laterSkip(70, null)).toBeNull();
    });
});

// ── Kept through a reload (the email code is read in another app) ────────

describe("the booking through a reload", () => {
    it("keeps only what it knows, for two hours, under the address without its tags", () => {
        const now = 1_800_000_000_000;
        const kept = (over: Record<string, unknown>) =>
            parseBookingDraft(
                JSON.stringify({
                    search: "service=svc_pt",
                    serviceId: "svc_pt",
                    skip: 14,
                    person: "staff_ritu",
                    startAt: "2026-09-20T01:30:00.000Z",
                    where: "ONLINE",
                    pay: "DESK",
                    phone: "98450 12345",
                    hadNote: true,
                    savedAt: now - 60_000,
                    ...over,
                }),
                now,
            );
        expect(kept({})).toMatchObject({
            serviceId: "svc_pt",
            skip: 14,
            person: "staff_ritu",
            startAt: "2026-09-20T01:30:00.000Z",
            where: "ONLINE",
            pay: "DESK",
            hadNote: true,
        });
        expect(
            kept({ note: "blood thinners", source: "qr-h7c" }),
        ).not.toHaveProperty("note");
        expect(kept({ source: "qr-h7c" })).not.toHaveProperty("source");
        expect(kept({ startAt: "soon", skip: 999, pay: "FREE" })).toMatchObject(
            { startAt: null, skip: 70, pay: null },
        );
        expect(kept({ serviceId: "../etc" })).toBeNull();
        expect(kept({ savedAt: now - BOOKING_DRAFT_MS - 1 })).toBeNull();
        expect(kept({ savedAt: now + 60_000 })).toBeNull();
        expect(parseBookingDraft("not json", now)).toBeNull();
        expect(parseBookingDraft(null, now)).toBeNull();

        expect(
            draftSearch("?service=svc_pt&src=qr-h7c&utm_source=ig&fbclid=x"),
        ).toBe("service=svc_pt");
    });
});

// ── Once booked ──────────────────────────────────────────────────────────

describe("the booked card's calendar", () => {
    it("builds the link from the booking alone", () => {
        const href = googleCalendarHref({
            title: "Cut & colour",
            startAt: "2026-09-20T01:30:00.000Z",
            endAt: "2026-09-20T02:30:00.000Z",
            description: "Need to change it?",
            location: " At Kavi Salon ",
        });
        const url = new URL(href);
        expect(url.searchParams.get("text")).toBe("Cut & colour");
        expect(url.searchParams.get("location")).toBe("At Kavi Salon");
        expect(
            new URL(
                googleCalendarHref({
                    title: "x",
                    startAt: "2026-09-20T01:30:00.000Z",
                    endAt: "2026-09-20T02:30:00.000Z",
                    description: "",
                    location: null,
                }),
            ).searchParams.has("location"),
        ).toBe(false);
    });
});

describe("the header's Sign in during a booking", () => {
    const entry = (signIn: BookingAccount["signIn"]) => (
        <AccountEntry
            customer={null}
            businessName="Pulse Fitness"
            api={signIn}
            loadOptions={vi.fn().mockResolvedValue(null)}
        />
    );
    const pressHeader = () =>
        fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    it("opens its own sheet before a time, focused, with no last-step words", () => {
        serve(() => json(ONE_DAYS));
        const flow = account({ customer: null });
        render(
            <>
                {entry(flow.signIn)}
                <BookingFlow
                    siteId="site_1"
                    page={PAGE}
                    apiUrl={API}
                    account={flow}
                />
            </>,
        );
        pressHeader();
        const sheet = screen.getByRole("dialog");
        expect(sheet).toHaveTextContent("Sign in to Pulse Fitness");
        expect(sheet).not.toHaveTextContent("Last step");
        expect(screen.getByLabelText("Email")).toHaveFocus();
    });
});

describe("a reload on Your details with the booking kept", () => {
    it("stays on the step: the address keeps its day and time while the times are read", async () => {
        const address =
            "/book?service=svc_pt&date=2026-09-20&start=07%3A00&step=details";
        window.history.replaceState(null, "", address);
        window.sessionStorage.setItem(
            "saroh.booking-draft",
            JSON.stringify({
                search: draftSearch(address.slice("/book".length)),
                serviceId: "svc_pt",
                skip: 0,
                person: null,
                startAt: "2026-09-20T01:30:00.000Z",
                where: null,
                pay: null,
                hadNote: false,
                savedAt: Date.now(),
            }),
        );
        let answer: (r: Response) => void = () => undefined;
        globalThis.fetch = vi.fn(
            () =>
                new Promise<Response>((done) => {
                    answer = done;
                }),
        );
        const seen: string[] = [];
        const replace = window.history.replaceState.bind(window.history);
        const spy = vi
            .spyOn(window.history, "replaceState")
            .mockImplementation((data, unused, url) => {
                if (url) seen.push(String(url));
                replace(data, unused, url);
            });
        try {
            render(
                <BookingFlow
                    siteId="site_1"
                    page={PAGE}
                    apiUrl={API}
                    account={account()}
                    initialServiceId="svc_pt"
                    initialDate="2026-09-20"
                    initialStart="07:00"
                    initialStep="details"
                />,
            );
            // The times not read yet: the address is the one reloaded.
            await new Promise((r) => setTimeout(r, 20));
            expect(seen.filter((u) => u.includes("step=when"))).toEqual([]);
            answer(json(ONE_DAYS));
            await new Promise((r) => setTimeout(r, 20));
            expect(seen.filter((u) => u.includes("step=when"))).toEqual([]);
            expect(window.location.search).toContain("start=07%3A00");
        } finally {
            spy.mockRestore();
        }
    });
});
