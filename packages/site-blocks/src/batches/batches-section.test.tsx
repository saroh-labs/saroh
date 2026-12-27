import type { RenderedTimetable } from "@saroh/block-contract";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import TimetableSection from "../blocks/timetable";
import type { BatchActions, MemberBatchStanding } from "./model";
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

    const now = new Date("2026-12-22T04:00:00Z");
    const single = {
        startAt: "2026-12-23T01:00:00Z",
        date: "2026-12-23",
        placesLeft: 3,
    };
    const withSingles = {
        ...SAMPLE_BATCHES,
        batches: SAMPLE_BATCHES.batches.map((b) => ({
            ...b,
            singles: [single],
        })),
    };
    const pack = {
        kind: "PACK",
        id: "pack",
        name: "10 classes",
        left: 6,
        useBy: "2027-02-01",
    };
    const booked = (state: string) => ({ ok: true, value: { state } });

    async function openOne(a: BatchActions, batches = withSingles) {
        render(
            <TimetableSection
                content={content}
                batches={batches}
                batchActions={a}
                now={now}
            />,
        );
        await screen.findAllByText("Included in your membership");
        fireEvent.click(screen.getByText("Morning strength"));
        fireEvent.click(screen.getByRole("button", { name: "Book one class" }));
        fireEvent.click(await screen.findByRole("button", { name: /3 left/ }));
    }

    it("shows the pack a single class comes out of, and uses a fresh key each time", async () => {
        const book = vi
            .fn()
            .mockResolvedValueOnce({ ok: false, status: 0, message: "Offline" })
            .mockResolvedValue(booked("CONFIRMED"));
        const a = actions({
            credit: vi
                .fn()
                .mockResolvedValue({ ok: true, value: { credit: pack } }),
            book,
        });
        await openOne(a);
        expect(await screen.findByText("10 classes")).toBeTruthy();
        expect(screen.queryByText(/paid online/i)).toBeNull();
        const go = () =>
            fireEvent.click(screen.getByRole("button", { name: /^Book Wed/ }));
        go();
        expect(await screen.findByText("Offline")).toBeTruthy();
        go();
        expect(await screen.findByText("Booked.")).toBeTruthy();
        const keys = book.mock.calls.map(
            (c) => (c[0] as { idempotencyKey: string }).idempotencyKey,
        );
        // The retry is the same attempt; nothing in it names the batch.
        expect(keys[0]).toBe(keys[1]);
        expect(keys[0]).not.toContain("morning");
        // Opened again: the form, never the last "Booked.".
        fireEvent.click(
            screen.getByRole("button", { name: "Back to classes" }),
        );
        fireEvent.click(screen.getByRole("button", { name: "Book one class" }));
        expect((await screen.findAllByText("Pick a day")).length).toBe(2);
        expect(screen.queryByText("Booked.")).toBeNull();
    });

    it("never says Booked for a booking that isn't", async () => {
        const a = actions({
            credit: vi
                .fn()
                .mockResolvedValue({ ok: true, value: { credit: pack } }),
            book: vi.fn().mockResolvedValue(booked("CANCELLED")),
        });
        await openOne(a);
        await screen.findByText("10 classes");
        fireEvent.click(screen.getByRole("button", { name: /^Book Wed/ }));
        expect(
            await screen.findByText("That class wasn't booked. Try again."),
        ).toBeTruthy();
        expect(screen.queryByText("Booked.")).toBeNull();
    });

    async function openWeek(a: BatchActions, batches = withSingles) {
        render(
            <TimetableSection
                content={content}
                batches={batches}
                batchActions={a}
                now={now}
            />,
        );
        await screen.findAllByText("Included in your membership");
        fireEvent.click(screen.getByText("Morning strength"));
        fireEvent.click(
            screen.getByRole("button", { name: "Join this batch" }),
        );
        fireEvent.click(
            await screen.findByRole("button", { name: /^Join Mon to Fri/ }),
        );
    }

    it("opens single classes when the last place has just gone", async () => {
        await openWeek(
            actions({
                join: vi.fn().mockResolvedValue({
                    ok: false,
                    status: 409,
                    message: "Full",
                    reason: "batch-full",
                }),
            }),
        );
        await screen.findByText(/Someone just took the last place/);
        const buttons = screen.getAllByRole("button", {
            name: "Book one class",
        });
        fireEvent.click(buttons[buttons.length - 1]);
        expect((await screen.findAllByText("Pick a day")).length).toBe(2);
    });

    it("says a join that waits for a yes is a request", async () => {
        await openWeek(
            actions({
                join: vi.fn().mockResolvedValue({
                    ok: true,
                    value: {
                        status: "PENDING",
                        booked: 0,
                        full: [],
                        position: null,
                    },
                }),
            }),
        );
        expect(await screen.findByText("Your request is sent.")).toBeTruthy();
        expect(screen.queryByText("You're in.")).toBeNull();
    });

    it("gives a member whose session ended a way to sign in", async () => {
        window.history.replaceState(null, "", "/?batch=morning&join=1");
        render(
            <TimetableSection
                content={content}
                batches={SAMPLE_BATCHES}
                batchActions={actions({
                    standing: vi.fn().mockResolvedValue({
                        ok: false,
                        status: 401,
                        message: "Sign in first.",
                        reason: "signed-out",
                    }),
                })}
                now={now}
            />,
        );
        expect(
            await screen.findByRole("button", { name: "Sign in" }),
        ).toBeTruthy();
        window.history.replaceState(null, "", "/");
    });

    /** A member's standing in one batch, none in the others. */
    const standingIn = (batchId: string, over: Partial<MemberBatchStanding>) =>
        vi.fn().mockResolvedValue({
            ok: true,
            value: {
                batches: SAMPLE_BATCHES.batches.map((b) => ({
                    batchId: b.id,
                    pays: [],
                    joined: null,
                    position: null,
                    ...(b.id === batchId ? over : {}),
                })),
                ended: null,
                plans: [],
            },
        });
    const draw = (a: BatchActions, batches = SAMPLE_BATCHES) =>
        render(
            <TimetableSection
                content={content}
                batches={batches}
                batchActions={a}
                now={now}
            />,
        );
    const press = (name: string | RegExp) =>
        fireEvent.click(screen.getByRole("button", { name }));

    it("says where they are on the waitlist, and lets them leave it", async () => {
        const leave = vi.fn().mockResolvedValue({
            ok: true,
            value: { keptUntil: "2026-12-27T18:30:00Z", was: "WAITING" },
        });
        const standing = standingIn("evening", {});
        standing.mockResolvedValueOnce(
            await standingIn("evening", { position: 2 })(),
        );
        draw(actions({ standing, leave }));
        fireEvent.click(await screen.findByText("Evening powerlifting"));
        expect(
            await screen.findByText("You're on the waitlist, 2nd in line."),
        ).toBeTruthy();
        expect(
            screen.queryByRole("button", { name: "Join the waitlist" }),
        ).toBeNull();
        press("Leave the waitlist");
        press("Yes, leave");
        expect(
            await screen.findByText(
                "You've left the waitlist. No class was booked.",
            ),
        ).toBeTruthy();
        expect(leave).toHaveBeenCalledWith("evening");
    });

    it("never offers the waitlist again to someone on it", async () => {
        window.history.replaceState(null, "", "/?batch=evening&join=1");
        const a = actions({
            standing: standingIn("evening", { position: 1 }),
        });
        draw(a);
        expect(
            await screen.findByRole("button", { name: "Back to the batch" }),
        ).toBeTruthy();
        expect(
            screen.queryByRole("button", { name: "Join the waitlist" }),
        ).toBeNull();
        window.history.replaceState(null, "", "/");
    });

    it("says a batch was left on that batch only, and what was given up", async () => {
        const leave = vi.fn().mockResolvedValue({
            ok: true,
            value: { keptUntil: "2026-12-27T18:30:00Z" },
        });
        draw(
            actions({
                standing: standingIn("lunch", {
                    joined: {
                        days: [1],
                        startsOn: "2026-12-22",
                        status: "PENDING",
                    },
                }),
                leave,
            }),
        );
        fireEvent.click(await screen.findByText("Lunch HIIT"));
        await screen.findByText(/You asked to join/);
        press("Take back my request");
        // Asked about this batch, not the next one opened.
        press("← All classes");
        fireEvent.click(screen.getByText("Morning strength"));
        expect(
            screen.queryByRole("button", { name: "Yes, take it back" }),
        ).toBeNull();
        press("← All classes");
        fireEvent.click(screen.getByText("Lunch HIIT"));
        press("Yes, take it back");
        await vi.waitFor(() => expect(leave).toHaveBeenCalledWith("lunch"));
        press("← All classes");
        fireEvent.click(screen.getByText("Morning strength"));
        expect(screen.queryByText(/took back|left this batch/)).toBeNull();
    });

    it("a membership that covers fewer days starts with none picked", async () => {
        const capped = (allowance: number | null) =>
            actions({
                standing: vi.fn().mockResolvedValue({
                    ok: true,
                    value: {
                        batches: SAMPLE_BATCHES.batches.map((b) => ({
                            batchId: b.id,
                            pays: [
                                {
                                    kind: "MEMBERSHIP",
                                    id: "sub",
                                    name: "Two a week",
                                    left: null,
                                    allowance,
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
            });
        const picked = async (allowance: number | null) => {
            const { unmount } = draw(capped(allowance));
            fireEvent.click(await screen.findByText("Morning strength"));
            press("Join this batch");
            const days = await screen.findByRole("group", { name: "Days" });
            const on = days.querySelectorAll('[aria-pressed="true"]').length;
            const text = days.textContent ?? "";
            const first = days.querySelector("button");
            if (first) fireEvent.click(first);
            const after = days.querySelectorAll('[aria-pressed="true"]').length;
            unmount();
            window.history.replaceState(null, "", "/");
            return { on, after, text };
        };
        const all = SAMPLE_BATCHES.batches[0].days.length;
        expect(await picked(null)).toMatchObject({ on: all, after: all - 1 });
        const two = await picked(9);
        expect(two).toMatchObject({ on: 0, after: 1 });
        expect(two.text).toContain(
            "Your membership covers up to 2 days a week.",
        );
    });

    it("says the business's own free-cancel rule for one class", async () => {
        const one = async (over: Partial<typeof SAMPLE_BATCHES>) => {
            const { unmount } = draw(actions(), { ...SAMPLE_BATCHES, ...over });
            fireEvent.click(await screen.findByText("Morning strength"));
            press("Book one class");
            await screen.findByText("Pick a day", { selector: "legend" });
            const words = screen.queryByText(/Free to cancel/)?.textContent;
            unmount();
            return words;
        };
        expect(await one({ freeCancelHours: 24 })).toBe(
            "Free to cancel until 1 day before the start.",
        );
        // No such rule, or an older API: nothing is promised.
        expect(await one({ freeCancelHours: null })).toBeUndefined();
        expect(await one({})).toBeUndefined();
    });
});
