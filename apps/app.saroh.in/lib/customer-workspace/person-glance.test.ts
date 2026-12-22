import { describe, expect, it } from "vitest";

import type { TimelineRow } from "./contact-timeline";
import type {
    CustomerDetail,
    DetailInvoice,
    DetailPack,
    DetailSubscription,
} from "./detail";
import { glanceRows } from "./person-glance";

const now = new Date("2026-12-21T04:00:00Z");
const d = {
    timezone: "Asia/Kolkata",
    contact: { createdAt: "2026-05-01T00:00:00Z" },
    stats: {},
    bookings: { from: "contact", past: [], upcoming: [] },
    subscriptions: { rows: [] },
} as unknown as CustomerDetail;

const row = (over: Partial<TimelineRow>): TimelineRow =>
    ({
        id: Math.random().toString(),
        kind: "bookings",
        how: "",
        tone: "plain",
        ref: { type: "booking", id: "b" },
        ...over,
    }) as TimelineRow;

describe("the phone's glance rows", () => {
    it("say Next, the membership, a pack and Unpaid, in the board's order", () => {
        const rows = glanceRows(
            d,
            {
                next: [
                    row({
                        at: "2026-12-23T01:00:00Z",
                        title: "Barbell basics",
                        result: "Booked",
                    }),
                    row({
                        at: "2026-12-27T02:30:00Z",
                        title: "Powerlifting",
                        result: "Waitlist",
                    }),
                ],
                sub: {
                    plan: { name: "Monthly membership" },
                    status: "ACTIVE",
                    cancelAtPeriodEnd: false,
                    currentPeriodEnd: "2027-01-04T00:00:00Z",
                    nextChargeAt: "2027-01-04T00:00:00Z",
                } as DetailSubscription,
                packs: [
                    {
                        id: "p1",
                        pack: { name: "PT pack" },
                        left: 3,
                        credits: 4,
                        expiresAt: "2027-03-31T00:00:00Z",
                    } as DetailPack,
                ],
                due: [
                    {
                        number: "INV-0157",
                        total: "1500",
                        currency: "INR",
                        dueAt: "2026-12-24T00:00:00Z",
                    } as DetailInvoice,
                ],
            },
            now,
        );
        expect(rows.map((r) => [r.key, r.title, r.sub])).toEqual([
            [
                "next",
                "Next: Wed 23 Dec, 6:30 am",
                "Barbell basics · and 1 waitlist place",
            ],
            ["sub", "Monthly membership · Active", "Renews 4 Jan 2027"],
            ["pack:p1", "PT pack · 3 of 4 left", "Ends 31 Mar 2027"],
            ["due", "Unpaid: INV-0157", "₹1,500 · due 24 Dec"],
        ]);
        expect(rows.at(-1)?.badge).toBe("Due");
    });

    it("say Nothing booked and No membership rather than leave a gap", () => {
        const rows = glanceRows(
            d,
            { next: [], sub: null, packs: [], due: [] },
            now,
        );
        expect(rows.map((r) => r.title)).toEqual([
            "Nothing booked",
            "No membership",
        ]);
    });
});
