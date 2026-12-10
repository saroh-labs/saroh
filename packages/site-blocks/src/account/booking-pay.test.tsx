import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BookingDetail } from "./booking-detail";
import type { AccountBookingRow } from "./bookings-model";

/**
 * "Pay ₹X" on a booking with money due (owner, 10 Dec): drawn only when the
 * API says it can be paid online and the site hands in a way to ask; it
 * asks for the booking by its ref (never an amount) and goes to the pay
 * page it is answered with, or says why it can't.
 */

const ROW: AccountBookingRow = {
    ref: "bk_1",
    service: "Check-up",
    serviceRef: "svc_1",
    startAt: "2026-10-05T04:30:00.000Z",
    endAt: "2026-10-05T05:30:00.000Z",
    timezone: "Asia/Kolkata",
    staff: "Dr. Rao",
    online: false,
    state: "booked",
    kind: "one",
    visit: null,
    cancelledLate: false,
    move: "sheet",
    cancel: null,
    due: { amount: "800.00", currency: "INR" },
    payOnline: true,
};

function draw(
    row: AccountBookingRow,
    pay?: (
        ref: string,
    ) => Promise<{ ok: true; url: string } | { ok: false; message: string }>,
    over = false,
) {
    return render(
        <BookingDetail
            row={row}
            over={over}
            labelledBy="b"
            onMove={() => undefined}
            onCancel={() => undefined}
            pay={pay}
        />,
    );
}

const assign = vi.fn();

afterEach(() => {
    assign.mockReset();
    vi.unstubAllGlobals();
});

describe("Pay ₹X on a booking's due", () => {
    it("asks by the booking's ref and goes to the pay page", async () => {
        Object.defineProperty(window, "location", {
            value: { ...window.location, assign },
            writable: true,
        });
        const pay = vi.fn(() =>
            Promise.resolve({
                ok: true as const,
                url: "https://pay.example.com/pay/tok",
            }),
        );
        draw(ROW, pay);
        fireEvent.click(screen.getByRole("button", { name: /^Pay ₹800 for/ }));
        await waitFor(() =>
            expect(assign).toHaveBeenCalledWith(
                "https://pay.example.com/pay/tok",
            ),
        );
        expect(pay).toHaveBeenCalledWith("bk_1");
        // The due line stays.
        expect(screen.getByText("₹800 to pay at the desk")).toBeTruthy();
    });

    it("says why when it can't be paid online", async () => {
        draw(ROW, () =>
            Promise.resolve({
                ok: false as const,
                message: "This can't be paid online right now.",
            }),
        );
        fireEvent.click(screen.getByRole("button", { name: /^Pay ₹800/ }));
        expect((await screen.findByRole("alert")).textContent).toBe(
            "This can't be paid online right now.",
        );
    });

    it("draws no button when online payment is off, or nothing is due", () => {
        const pay = vi.fn();
        draw({ ...ROW, payOnline: false }, pay);
        expect(screen.queryByRole("button", { name: /^Pay/ })).toBeNull();
        // The due line stays without it.
        expect(screen.getByText("₹800 to pay at the desk")).toBeTruthy();
        draw({ ...ROW, due: null }, pay);
        expect(screen.queryByRole("button", { name: /^Pay/ })).toBeNull();
        draw(ROW);
        expect(screen.queryByRole("button", { name: /^Pay/ })).toBeNull();
    });

    it("offers it after the visit, while it is still owed", () => {
        draw({ ...ROW, state: "attended" }, vi.fn(), true);
        expect(
            screen.getByRole("button", { name: /^Pay ₹800 for/ }),
        ).toBeTruthy();
        expect(screen.getByText("₹800 still to pay")).toBeTruthy();
    });
});
