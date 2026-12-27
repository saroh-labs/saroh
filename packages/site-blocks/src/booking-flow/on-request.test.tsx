import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it } from "vitest";

import type { AccountBookingRow } from "../account/bookings-model";
import { bookingTag } from "../account/bookings-model";
import type { Phase } from "./flow-state";
import { payWords } from "./flow-words";
import { LookBooked } from "./look-booked";
import { finalLabel } from "./look-words";
import type { BookingPageData, BookingService } from "./model";
import { isBookingPage } from "./model";

/**
 * A service booked on request (DEC-307): the button says it's a request,
 * no way to pay is offered, the done screen says the business will
 * confirm it, and the customer's bookings say Requested.
 */

const SERVICE = {
    id: "s1",
    name: "Bridal makeup",
    description: null,
    durationMinutes: 120,
    kind: "one",
    capacity: 1,
    priceCents: 1_500_000,
    currency: "INR",
    online: false,
    staff: [],
    onRequest: true,
} as unknown as BookingService;

const PAGE: BookingPageData = {
    businessName: "Glow Studio",
    open: true,
    timezone: "Asia/Kolkata",
    payOnline: true,
    currency: "INR",
    rules: {
        bookAheadDays: 21,
        latestBookingMinutes: 60,
        freeCancelHours: null,
        bookingPayment: "EITHER",
    } as unknown as BookingPageData["rules"],
    services: [SERVICE],
};

describe("booked on request", () => {
    it("the last button sends a request", () => {
        expect(
            finalLabel({
                pay: "DESK",
                payingNow: "",
                waitMode: null,
                onRequest: true,
            }),
        ).toBe("Send booking request");
        expect(finalLabel({ pay: "DESK", payingNow: "", waitMode: null })).toBe(
            "Confirm booking",
        );
    });

    it("offers no way to pay, and isn't called unpayable", () => {
        const words = payWords({
            page: PAGE,
            service: SERVICE,
            credit: null,
            payChoice: null,
            waitMode: null,
        });
        expect(words.choices).toEqual([]);
        expect(words.unpayable).toBeNull();
        expect(words.pay).toBe("DESK");
    });

    it("the page's read takes onRequest, and refuses a strange one", () => {
        expect(isBookingPage(PAGE)).toBe(true);
        expect(
            isBookingPage({
                ...PAGE,
                services: [{ ...SERVICE, onRequest: "yes" }],
            }),
        ).toBe(false);
    });

    it("the done screen says the business will confirm it", () => {
        const phase = {
            kind: "done",
            booking: {
                reference: "GS-1",
                startAt: "2026-12-22T05:30:00.000Z",
                endAt: "2026-12-22T07:30:00.000Z",
                serviceName: "Bridal makeup",
                online: false,
                meetingUrl: null,
                state: "REQUESTED",
                holdExpiresAt: null,
                payToken: null,
                reach: { email: true },
            },
            paid: false,
            price: null,
            when: "Tue 22 Dec at 11:00 am",
            first: "Asha",
        } as unknown as Extract<Phase, { kind: "done" }>;
        render(
            <LookBooked
                look="quiet"
                phase={phase}
                headingRef={createRef()}
                business="Glow Studio"
                where={null}
                address={null}
                rules={{
                    bookAheadDays: 21,
                    latestBookingMinutes: 60,
                    freeCancelHours: null,
                }}
                zone="Asia/Kolkata"
                now={null}
                onAgain={() => undefined}
            />,
        );
        expect(
            screen.getByRole("heading", {
                level: 1,
                name: "Request sent, Asha.",
            }),
        ).toBeVisible();
        expect(
            screen.getByText(
                "Glow Studio will confirm it. You'll hear from them once they do.",
            ),
        ).toBeVisible();
    });

    it("the customer's bookings say Requested", () => {
        expect(bookingTag({ state: "requested" } as AccountBookingRow)).toBe(
            "Requested",
        );
    });
});
