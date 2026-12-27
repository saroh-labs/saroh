import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { AccountBookingRow } from "../account/bookings-model";
import type { BookingLink } from "./booking-link";
import { isBookingLink } from "./booking-link";
import { BookingLinkPage } from "./booking-link-page";

vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }),
}));

/**
 * The reminder's Move and Cancel page (DEC-314, board FD-VG3-2A): opening
 * it changes nothing; past the free-cancel time it says so, and Cancel
 * follows the business's choice; an ended link says why.
 */

const ROW: AccountBookingRow = {
    ref: "bk_1",
    service: "Morning strength",
    serviceRef: "svc_1",
    startAt: "2026-12-23T01:00:00.000Z",
    endAt: "2026-12-23T02:00:00.000Z",
    timezone: "Asia/Kolkata",
    staff: "Vikram",
    online: false,
    state: "booked",
    kind: "class",
    visit: null,
    cancelledLate: false,
    move: "page",
    cancel: {
        late: false,
        freeUntil: "2026-12-22T13:00:00.000Z",
        money: "none",
        credit: "back",
    },
    paid: null,
    due: null,
    meetingUrl: null,
    payOnline: false,
};

const TERMS = {
    late: false,
    freeUntil: "2026-12-22T13:00:00.000Z",
    money: "none" as const,
    credit: "back" as const,
};

const LINK: BookingLink = {
    state: "open",
    business: "Ironworks",
    who: "Kabir A.",
    phone: "+91 98XXX XXXXX",
    afterFreeCancel: "FREE_UP",
    latestBookingMinutes: 120,
    cancelledAt: null,
    booking: ROW,
};

function api() {
    return {
        times: vi.fn(() => new Promise<never>(() => undefined)),
        move: vi.fn(),
        cancel: vi.fn(),
    };
}

describe("the reminder's booking page", () => {
    it("shows Move and Cancel and the rule, and changes nothing on open", () => {
        const a = api();
        render(<BookingLinkPage link={LINK} api={a} />);
        expect(
            screen.getByRole("button", { name: "Move to another time" }),
        ).toBeTruthy();
        expect(
            screen.getByRole("button", { name: "Cancel my place" }),
        ).toBeTruthy();
        expect(screen.getByText(/Free to move or cancel until/)).toBeTruthy();
        expect(a.move).not.toHaveBeenCalled();
        expect(a.cancel).not.toHaveBeenCalled();
    });

    it("opens the cancel sheet from the email's button, still changing nothing", () => {
        const a = api();
        render(<BookingLinkPage link={LINK} api={a} initial="cancel" />);
        // The board's words on this page (FD-VG3-2A).
        expect(screen.getByText("Cancel your place?")).toBeTruthy();
        expect(screen.getAllByText("Keep my place").length).toBeGreaterThan(0);
        expect(
            screen.getAllByRole("button", { name: "Cancel my place" }).length,
        ).toBeGreaterThan(0);
        fireEvent.click(
            screen.getByRole("button", {
                name: "Move to another time instead",
            }),
        );
        expect(screen.queryByText("Cancel your place?")).toBeNull();
        expect(a.cancel).not.toHaveBeenCalled();
    });

    it("past the free-cancel time offers Keep my place and Free up my place anyway", () => {
        const late = {
            ...LINK,
            booking: {
                ...ROW,
                move: "call" as const,
                cancel: { ...TERMS, late: true, credit: "kept" as const },
            },
        };
        render(<BookingLinkPage link={late} api={api()} />);
        expect(screen.getByText("Too late to cancel free")).toBeTruthy();
        expect(screen.getByText("Keep my place")).toBeTruthy();
        fireEvent.click(
            screen.getByRole("button", { name: "Free up my place anyway" }),
        );
        expect(screen.getByText("Cancel your place?")).toBeTruthy();
    });

    it("hides Cancel after the free-cancel time when the business chose to", () => {
        const late = {
            ...LINK,
            afterFreeCancel: "HIDE" as const,
            booking: {
                ...ROW,
                move: "call" as const,
                cancel: { ...TERMS, late: true },
            },
        };
        render(<BookingLinkPage link={late} api={api()} />);
        expect(screen.queryByText("Free up my place anyway")).toBeNull();
    });

    it("says when the link has ended", () => {
        render(
            <BookingLinkPage
                link={{ ...LINK, state: "started" }}
                api={api()}
            />,
        );
        expect(screen.getByText("This class has started")).toBeTruthy();
        render(
            <BookingLinkPage
                link={{ ...LINK, state: "class-cancelled" }}
                api={api()}
            />,
        );
        expect(screen.getByText("This class is off")).toBeTruthy();
    });

    it("says who cancelled: them, the business, or neither when it isn't known", () => {
        const gone = {
            ...LINK,
            state: "cancelled" as const,
            cancelledAt: "2026-12-20T05:00:00.000Z",
        };
        const text = (cancelledBy?: "CUSTOMER" | "BUSINESS" | null) => {
            const { container, unmount } = render(
                <BookingLinkPage link={{ ...gone, cancelledBy }} api={api()} />,
            );
            const words = container.textContent;
            unmount();
            return words;
        };
        expect(text("CUSTOMER")).toContain("You cancelled this place on");
        const theirs = text("BUSINESS");
        expect(theirs).toContain("Ironworks cancelled this place on");
        expect(theirs).toContain("call +91 98XXX XXXXX");
        expect(theirs).not.toContain("You cancelled");
        for (const words of [text(null), text(undefined)]) {
            expect(words).toContain("This place was cancelled on");
            expect(words).not.toContain("You cancelled");
        }
    });

    it("never calls a one-to-one booking a class, nor claims an email", () => {
        const one = { ...ROW, kind: "one" as const, service: "Deep tissue" };
        const late = {
            ...one,
            move: "call" as const,
            cancel: { ...TERMS, late: true },
        };
        const pages: BookingLink[] = [
            { ...LINK, booking: one },
            { ...LINK, booking: late },
            { ...LINK, booking: late, afterFreeCancel: "HIDE" },
            { ...LINK, booking: one, state: "started" },
            { ...LINK, booking: one, state: "cancelled" },
            { ...LINK, booking: one, state: "class-cancelled" },
        ];
        for (const link of pages) {
            const { container, unmount } = render(
                <BookingLinkPage link={link} api={api()} />,
            );
            const words = container.textContent;
            expect(words).not.toMatch(/class|timetable|place/i);
            expect(words).not.toMatch(/email/i);
            unmount();
        }
    });

    it("reads only a link it knows", () => {
        expect(isBookingLink(LINK)).toBe(true);
        expect(isBookingLink({ ...LINK, state: "nope" })).toBe(false);
        expect(isBookingLink(null)).toBe(false);
    });
});
