import { describe, expect, it } from "vitest";

import type { VisitsOfContact } from "@/lib/check-in/types";

import type { TimelineRow } from "./contact-timeline";
import { byDay, failedLine } from "./contact-timeline";
import type {
    CustomerDetail,
    DetailBooking,
    DetailOrder,
    DetailSubscription,
} from "./detail";
import { isNewPerson, stripFor, stripMissing } from "./person-strip";

const IST = "Asia/Kolkata";
const NOW = new Date("2026-09-23T10:00:00Z");
const STORE = { id: "s1", name: "Rye & Co." };

function order(over: Partial<DetailOrder> = {}): DetailOrder {
    return {
        id: "o1",
        number: "1063",
        placedAt: "2026-09-23T07:14:00Z",
        status: "DELIVERED",
        paymentStatus: "PAID",
        itemCount: 1,
        items: [
            {
                productId: "p1",
                name: "Sourdough loaf",
                variant: "800g",
                quantity: 1,
            },
        ],
        fulfilmentType: "PICKUP",
        stage: "COLLECTED",
        delivery: null,
        total: "500.00",
        currency: "INR",
        via: { customerId: "c1", storefront: STORE },
        ...over,
    };
}

function booking(over: Partial<DetailBooking> = {}): DetailBooking {
    return {
        id: "b1",
        startAt: "2026-09-25T01:30:00Z",
        endAt: "2026-09-25T02:30:00Z",
        timezone: IST,
        service: { id: "sv1", name: "HIIT class" },
        isClass: true,
        staff: { id: "st1", name: "Vikram" },
        status: "CONFIRMED",
        outcome: null,
        paidWithPack: false,
        paidWith: "MEMBERSHIP",
        packName: null,
        cancelledLate: false,
        ...over,
    };
}

function shop(over: Partial<CustomerDetail> = {}): CustomerDetail {
    return {
        contact: {
            id: "c1",
            name: "Priya Raman",
            firstName: "Priya",
            lastName: "Raman",
            email: "priya@example.in",
            phone: null,
            company: null,
            source: null,
            createdAt: "2026-07-01T00:00:00Z",
        },
        money: true,
        timezone: IST,
        stats: {
            orders: 2,
            spent: [{ currency: "INR", amount: "1500.00" }],
            owed: { totals: [], unpaidCount: 0, overdueCount: 0 },
        },
        notes: { from: "contact", rows: [], allergenChoices: [] },
        allergens: [],
        linkedCustomers: [],
        possibleMatches: [],
        orders: {
            from: "linked-customers",
            rows: [
                order({ status: "PENDING", stage: "NEW" }),
                order({
                    id: "o2",
                    number: "1050",
                    placedAt: "2026-08-12T05:00:00Z",
                    fulfilmentType: "LOCAL_DELIVERY",
                    delivery: "14 Hill Road, Bengaluru",
                    total: "1000.00",
                }),
            ],
        },
        subscriptions: { from: "contact", rows: [] },
        invoices: { from: "contact", rows: [] },
        consent: { status: null, source: null, at: null },
        unavailable: [],
        ...over,
    };
}

function gym(over: Partial<CustomerDetail> = {}): CustomerDetail {
    const base = shop();
    delete base.orders;
    delete base.linkedCustomers;
    delete base.possibleMatches;
    return {
        ...base,
        stats: {
            bookings: 4,
            attended: 3,
            noShows: 1,
            lateCancels: 0,
            classesLeft: {
                total: 9,
                packs: 1,
                membership: 8,
                nextExpiry: "2026-10-20T00:00:00Z",
                allowance: {
                    subscriptionId: "sub1",
                    plan: "Yearly membership",
                    perMonth: 8,
                    used: 0,
                    left: 8,
                    resetsAt: "2026-09-30T18:30:00Z",
                    paused: false,
                },
            },
        },
        bookings: {
            from: "contact",
            upcoming: [booking()],
            past: [
                booking({
                    id: "b2",
                    startAt: "2026-09-10T01:30:00Z",
                    outcome: "NO_SHOW",
                }),
            ],
        },
        packs: { from: "contact", rows: [] },
        ...over,
    };
}

const visits = (over: Partial<VisitsOfContact> = {}): VisitsOfContact => ({
    lastCameAt: "2026-09-23T01:39:00Z",
    last30: 11,
    total: 64,
    firstAt: "2026-05-24T12:00:00Z",
    classes: { came: 18, no: 2, notMarked: 3 },
    weeks: [],
    lines: [
        {
            key: "l1",
            at: "2026-09-23T01:39:00Z",
            kind: "class",
            name: "Powerlifting",
            how: "QR",
            by: null,
            state: "came",
        },
    ],
    more: false,
    ...over,
});

describe("the strip picks its numbers (DEC-316)", () => {
    it("a gym: Last came, Visits in 30 days, Membership used", () => {
        const tiles = stripFor(gym(), visits(), NOW);
        expect(tiles.map((t) => t.label)).toEqual([
            "Last came",
            "Visits, 30 days",
            "Membership used",
        ]);
        expect(tiles[1]?.value).toBe("11");
        expect(tiles[1]?.sub).toMatch(/^64 since /);
        expect(tiles[2]?.value).toBe("8 of 8 left this month");
        expect(tiles[0]?.sub).toBe("Powerlifting");
    });

    it("an unlimited membership says so, and only that one", () => {
        const plan = (over: Partial<DetailSubscription>) =>
            gym({
                stats: { ...gym().stats, classesLeft: null },
                subscriptions: {
                    from: "contact",
                    rows: [
                        {
                            id: "s1",
                            plan: { id: "p", name: "Monthly" },
                            status: "ACTIVE",
                            interval: "MONTH",
                            price: "1500.00",
                            currency: "INR",
                            currentPeriodStart: "2026-09-04T00:00:00Z",
                            currentPeriodEnd: "2026-10-04T00:00:00Z",
                            nextChargeAt: "2026-10-04T00:00:00Z",
                            cancelAtPeriodEnd: false,
                            pausedAt: null,
                            cancelledAt: null,
                            ...over,
                        },
                    ],
                },
            });
        const used = (d: CustomerDetail) => stripFor(d, visits(), NOW)[2];
        expect(used(plan({ unlimitedClasses: "ALL" })).value).toBe("Unlimited");
        // No classes in the plan, or an API that doesn't say.
        expect(used(plan({ unlimitedClasses: null })).value).toBe("Active");
        expect(used(plan({})).value).toBe("Active");
        // The count of classes failed: a dash, never "Unlimited".
        const failed = {
            ...plan({}),
            unavailable: [{ source: "membership", label: "Membership" }],
        };
        expect(used(failed).value).toBeNull();
    });

    it("visits that didn't load are dashes, with one line", () => {
        const tiles = stripFor(gym(), "failed", NOW);
        expect(tiles[0]?.value).toBeNull();
        expect(stripMissing(tiles)).toBe(
            "Last came and Visits, 30 days didn't load.",
        );
    });

    it("a shop: Orders, Spent, Usually buys", () => {
        const tiles = stripFor(shop(), null, NOW);
        expect(tiles.map((t) => t.label)).toEqual([
            "Orders",
            "Spent",
            "Usually buys",
        ]);
        expect(tiles[2]?.value).toBe("Sourdough loaf");
    });

    it("someone new: Joined, First booking, Membership", () => {
        const d = gym({
            stats: { bookings: 0, orders: 0 },
            bookings: { from: "contact", upcoming: [], past: [] },
        });
        expect(isNewPerson(d, visits({ total: 0 }))).toBe(true);
        expect(
            stripFor(d, visits({ total: 0 }), NOW).map((t) => t.label),
        ).toEqual(["Joined", "First booking", "Membership"]);
    });
});

const row = (at: string, id: string): TimelineRow => ({
    id,
    at,
    kind: "visits",
    title: "Gym visit",
    how: "",
    result: "Came",
    tone: "good",
    ref: { type: "visit", id },
});

describe("the feed (FD-VG9-2A-Feed)", () => {
    it("groups rows by the business's day, with Today", () => {
        const groups = byDay(
            [
                row("2026-09-23T03:00:00Z", "a"),
                row("2026-09-23T01:00:00Z", "b"),
                row("2026-09-21T03:00:00Z", "c"),
            ],
            IST,
            NOW,
        );
        expect(groups.map((g) => g.label)).toEqual([
            "Today · Wed 23 Sep",
            "Mon 21 Sep",
        ]);
        expect(groups[0]?.rows).toHaveLength(2);
    });

    it("says which sources failed in one line", () => {
        expect(failedLine([])).toBeNull();
        expect(failedLine(["orders"])).toBe(
            "Orders didn't load. Everything else is here.",
        );
    });
});
