import type { RenderedTimetable } from "@saroh/block-contract";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import TimetableSection from "../blocks/timetable";
import type { BatchActions } from "./model";
import { SAMPLE_BATCHES } from "./sample";

const content = { variant: "batches" } as RenderedTimetable;

function actions(over: Partial<BatchActions> = {}): BatchActions {
    return {
        businessName: "Ironworks",
        customer: {
            email: "kabir@example.com",
            name: "Kabir",
        },
        signInOptions: {
            businessName: "Ironworks",
            phone: null,
            challenge: { required: false, siteKey: null },
        },
        signIn: {} as BatchActions["signIn"],
        standing: vi.fn().mockResolvedValue({
            ok: true,
            value: {
                batches: SAMPLE_BATCHES.batches.map((b) => ({
                    batchId: b.id,
                    pays: [
                        {
                            kind: "MEMBERSHIP",
                            id: "sub",
                            name: "Coached strength",
                            left: null,
                            allowance: null,
                            resetsOn: "2027-01-01",
                        },
                    ],
                    joined: null,
                    position: null,
                })),
                ended: null,
                plans: [],
            },
        }),
        join: vi.fn().mockResolvedValue({
            ok: true,
            value: { status: "ACTIVE", booked: 8, full: [], position: null },
        }),
        credit: vi.fn(),
        book: vi.fn(),
        membershipsHref: "/prices",
        ...over,
    };
}

describe("the batches look of a timetable (DEC-315)", () => {
    it("reads each batch once, with its days and places", () => {
        render(<TimetableSection content={content} batches={SAMPLE_BATCHES} />);
        expect(screen.getByText("Morning strength")).toBeTruthy();
        expect(screen.getByText("Mon to Fri")).toBeTruthy();
        expect(screen.getByText("Full · waitlist")).toBeTruthy();
        expect(
            screen.getByText("6:30 am · 60 min · Coach Vikram"),
        ).toBeTruthy();
    });

    it("shows an unlimited member's batches as included, and joins in one sheet", async () => {
        const a = actions();
        render(
            <TimetableSection
                content={content}
                batches={SAMPLE_BATCHES}
                batchActions={a}
                now={new Date("2026-12-22T04:00:00Z")}
            />,
        );
        expect(
            (await screen.findAllByText("Included in your membership")).length,
        ).toBe(4);
        fireEvent.click(screen.getByText("Morning strength"));
        fireEvent.click(
            screen.getByRole("button", { name: "Join this batch" }),
        );
        const join = await screen.findByRole("button", {
            name: "Join Mon to Fri from 22 Dec",
        });
        fireEvent.click(join);
        expect(await screen.findByText("You're in.")).toBeTruthy();
        expect(a.join).toHaveBeenCalledWith(
            "morning",
            {
                days: [1, 2, 3, 4, 5],
                startsOn: "2026-12-22",
                pay: "MEMBERSHIP",
                creditId: "sub",
            },
            false,
        );
    });

    it("keeps the choices when a join fails", async () => {
        const a = actions({
            join: vi
                .fn()
                .mockResolvedValue({ ok: false, status: 0, message: "" }),
        });
        render(
            <TimetableSection
                content={content}
                batches={SAMPLE_BATCHES}
                batchActions={a}
                now={new Date("2026-12-22T04:00:00Z")}
            />,
        );
        await screen.findAllByText("Included in your membership");
        fireEvent.click(screen.getByText("Lunch HIIT"));
        fireEvent.click(
            screen.getByRole("button", { name: "Join this batch" }),
        );
        fireEvent.click(
            await screen.findByRole("button", {
                name: /^Join Mon, Wed and Fri/,
            }),
        );
        expect(
            await screen.findByText(
                "We couldn't join you to the batch. Nothing was booked or charged. Try again.",
            ),
        ).toBeTruthy();
        expect(
            screen.getByRole("button", { name: /^Join Mon, Wed and Fri/ }),
        ).toBeTruthy();
    });
});
