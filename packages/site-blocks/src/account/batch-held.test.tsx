import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { BatchTaken, MemberBatches } from "../batches/model";
import { BatchHeldPlaces } from "./batch-held";

vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn() }),
}));

const standing = (
    over: Partial<MemberBatches["batches"][number]>,
): MemberBatches => ({
    batches: [
        {
            batchId: "b",
            name: "Morning strength",
            timezone: "UTC",
            pays: [],
            joined: null,
            position: null,
            ...over,
        },
    ],
    ended: null,
    plans: [],
});

describe("a batch place held for the member (DEC-315)", () => {
    it.each<[BatchTaken, RegExp]>([
        [{ booked: 4, status: "ACTIVE" }, /Your classes are booked/],
        [{ booked: 0, status: "ACTIVE" }, /No class is booked yet/],
        [{ booked: 0, status: "PENDING" }, /until the business says yes/],
    ])("says what taking it led to: %o", async (value, words) => {
        render(
            <BatchHeldPlaces
                standing={standing({ offeredUntil: "2026-12-23T00:00:00Z" })}
                take={vi.fn().mockResolvedValue({ ok: true, value })}
                now="2026-12-22T00:00:00Z"
            />,
        );
        fireEvent.click(screen.getByRole("button", { name: "Take my place" }));
        expect((await screen.findByRole("status")).textContent).toMatch(words);
    });

    it("says when what paid for a place has ended", () => {
        render(
            <BatchHeldPlaces
                standing={standing({
                    joined: {
                        days: [1],
                        startsOn: "2026-12-01",
                        status: "ACTIVE",
                        needsCredit: true,
                    },
                })}
                take={vi.fn()}
                now="2026-12-22T00:00:00Z"
            />,
        );
        expect(screen.getByText(/no new class is booked/)).toBeTruthy();
    });

    it("shows a place on a waitlist, and leaves it", async () => {
        const leave = vi.fn().mockResolvedValue({
            ok: true,
            value: { keptUntil: "2026-12-27T00:00:00Z", was: "WAITING" },
        });
        render(
            <BatchHeldPlaces
                standing={standing({ position: 3 })}
                take={vi.fn()}
                leave={leave}
                now="2026-12-22T00:00:00Z"
            />,
        );
        expect(screen.getByText(/3rd in line/)).toBeTruthy();
        fireEvent.click(
            screen.getByRole("button", {
                name: "Leave the waitlist for Morning strength",
            }),
        );
        expect((await screen.findByRole("status")).textContent).toBe(
            "You've left the waitlist. No class was booked.",
        );
        expect(leave).toHaveBeenCalledWith("b");
        expect(screen.queryByText(/3rd in line/)).toBeNull();
    });

    it("says when none of the days they joined for run any more", () => {
        render(
            <BatchHeldPlaces
                standing={standing({
                    joined: {
                        days: [],
                        startsOn: "2026-12-01",
                        status: "ACTIVE",
                    },
                })}
                take={vi.fn()}
                now="2026-12-22T00:00:00Z"
            />,
        );
        expect(screen.getByText(/no longer run/)).toBeTruthy();
    });
});
