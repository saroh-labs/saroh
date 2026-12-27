/**
 * A booking request (DEC-307) on the bookings screens: the word
 * "Request" wherever a booking's state is said, Confirm or Turn down in
 * the quick look's More, and its history lines.
 */
import { describe, expect, it } from "vitest";

import { eventTitle } from "@/components/bookings/booking-page/cards";
import { moreItems } from "@/components/bookings/quick-look/quick-look-state";
import { payBadge, ROW_STATUS, rowStatus } from "@/lib/services/all-bookings";
import { pageBadge } from "@/lib/services/booking-page";
import { bookingState, STATE_LABEL } from "@/lib/services/diary";
import type { BookingEvent } from "@/lib/services/service";

const event = (type: BookingEvent["type"]): BookingEvent => ({
    id: "e1",
    type,
    actor: null,
    fromStartAt: null,
    toStartAt: null,
    createdAt: "2026-12-20T09:00:00.000Z",
});

describe("a booking request", () => {
    it("reads Request on the list, the diary and its page", () => {
        const b = {
            status: "REQUESTED" as const,
            outcome: null,
            endAt: "2030-01-01T10:00:00.000Z",
            paidWith: null,
            paidAtDesk: null,
            pay: undefined,
        };
        const status = rowStatus(b, Date.parse("2026-12-20T00:00:00Z"));
        expect(status).toBe("requested");
        expect(ROW_STATUS[status].label).toBe("Request");
        expect(payBadge({ pay: undefined }, status)).toBeNull();
        expect(STATE_LABEL[bookingState(b)]).toBe("Request");
        expect(
            pageBadge({ status: "REQUESTED", outcome: null, ended: false })
                .label,
        ).toBe("Request");
    });

    it("offers Confirm or turn down, and Turn down last in red", () => {
        const items = moreItems(
            {
                state: "requested",
                canBook: true,
                canArrive: false,
                canNoShow: false,
                canTakeNow: false,
                canNext: false,
                held: false,
                hasPerson: true,
            },
            { first: "Asha", amount: null },
        );
        expect(items.map((i) => i.label)).toEqual([
            "Open Asha's page",
            "Confirm or turn down",
            "Turn down",
        ]);
        expect(items.at(-1)?.danger).toBe(true);
    });

    it("has history words for a confirm, and for each undo", () => {
        expect(eventTitle(event("CONFIRMED"), "Asia/Kolkata")).toBe(
            "Request confirmed",
        );
        expect(eventTitle(event("CONFIRM_UNDONE"), "Asia/Kolkata")).toBe(
            "Confirm undone",
        );
        expect(eventTitle(event("OUTCOME_CLEARED"), "Asia/Kolkata")).toBe(
            "Came or didn't come undone",
        );
    });
});
