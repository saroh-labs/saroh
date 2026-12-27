// @vitest-environment jsdom
/** "Check someone in": Undo takes back exactly what that press did. */
import { act } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { stage } from "@/components/commerce/product-settings/test-kit";
import type { PersonOptions } from "@/lib/check-in/types";

import { CheckSomeoneIn, optionsFor } from "./check-someone-in";

const h = vi.hoisted(() => ({
    mark: vi.fn(() => Promise.resolve({ ok: true })),
    checkIn: vi.fn((_input: unknown) =>
        Promise.resolve({
            ok: true,
            data: { visitId: "v1", bookingId: "b9" },
        }),
    ),
    undoJoin: vi.fn(() => Promise.resolve({ ok: true })),
    undo: null as (() => Promise<boolean>) | null,
}));
const person: PersonOptions = {
    contactId: "c1",
    name: "Neha Rao",
    standing: { kind: "PAUSED", name: "Monthly", until: null },
    booked: [
        { bookingId: "b1", name: "Yoga", startAt: "2026-12-26T06:00:00.000Z" },
    ],
    classes: [
        {
            serviceId: "s1",
            name: "Spin",
            startAt: "2026-12-26T08:00:00.000Z",
            placesLeft: 2,
            free: false,
            credit: {
                kind: "MEMBERSHIP",
                id: "sub1",
                name: "Monthly",
                left: 3,
            },
            refusal: null,
        },
    ],
    joinUsesCredit: true,
    alreadyInAt: null,
};
vi.mock("@/lib/check-in/use-check-in", () => ({
    usePersonOptions: () => ({ data: person, isError: false }),
    useCheckInPerson: () => ({
        isPending: false,
        mutateAsync: h.checkIn,
    }),
    useMarkPresent: () => ({ mutateAsync: h.mark }),
    useUndoVisit: () => ({ mutateAsync: vi.fn() }),
    useUndoJoin: () => ({ mutateAsync: h.undoJoin }),
}));
vi.mock("@/components/customers/person-search", () => ({
    PersonSearch: () => null,
}));
vi.mock("@saroh/ui/toast", () => ({
    showError: vi.fn(),
    showUndo: (_said: string, undo: () => Promise<boolean>) => {
        h.undo = undo;
    },
}));

const s = stage();
beforeEach(() => {
    s.mount();
    h.mark.mockClear();
    h.undoJoin.mockClear();
});
afterEach(() => s.unmount());

function press(role: string, label: string) {
    const el = Array.from(
        document.querySelectorAll<HTMLElement>(`${role}, [role="${role}"]`),
    ).find((e) =>
        (e.closest("label")?.textContent ?? e.textContent).startsWith(label),
    );
    if (!el) throw new Error(`no ${label}: ${document.body.innerHTML}`);
    el.click();
}

async function checkInAs(option: string) {
    s.render(
        <CheckSomeoneIn open onClose={vi.fn()} zone="UTC" contactId="c1" />,
    );
    act(() => press("radio", option));
    await act(async () => {
        press("button", "Check in Neha");
        await Promise.resolve();
    });
    await act(async () => {
        await h.undo?.();
    });
}

it("undoes a class joined at the door by cancelling that booking", async () => {
    await checkInAs("Join Spin");
    // Books with what the sheet said it would use.
    expect(h.checkIn.mock.calls.at(-1)?.[0]).toMatchObject({
        join: { serviceId: "s1", uses: "sub1" },
    });
    expect(h.undoJoin).toHaveBeenCalledWith({ bookingId: "b9" });
    expect(h.mark).not.toHaveBeenCalled();
});

it("undoes their own booking by unmarking it only", async () => {
    await checkInAs("Yoga");
    expect(h.mark).toHaveBeenCalledWith({ bookingId: "b9", outcome: null });
    expect(h.undoJoin).not.toHaveBeenCalled();
});

it("says what each class really uses, not what their standing suggests", () => {
    const line = (over: Partial<PersonOptions["classes"][number]>) =>
        optionsFor(
            {
                ...person,
                standing: {
                    kind: "MEMBERSHIP",
                    name: "Monthly",
                    renewsOn: "2027-01-01T00:00:00.000Z",
                    daysLeft: 6,
                },
                classes: person.classes.map((c) => ({ ...c, ...over })),
            },
            "UTC",
        ).at(-1);
    const pack = {
        kind: "PACK",
        id: "p1",
        name: "10 classes",
        left: 4,
    } as const;
    expect(line({})?.note).toBe(
        "2 places left · Included in Monthly, 1 of 3 left",
    );
    expect(
        line({
            credit: {
                kind: "MEMBERSHIP",
                id: "sub1",
                name: "Monthly",
                left: null,
            },
        })?.note,
    ).toBe("2 places left · Included in Monthly");
    expect(line({ credit: pack })?.note).toBe(
        "2 places left · Uses 1 of 4 left on 10 classes",
    );
    expect(line({ credit: null })?.note).toBe(
        "2 places left · No membership or pack covers it, so they pay as for any booking",
    );
    expect(line({ credit: null, free: true })?.note).toBe(
        "2 places left · Free",
    );
    expect(line({ credit: pack, refusal: "Your role can't." })).toMatchObject({
        note: "10 classes would pay for it. Your role can't. Ask the owner or an admin.",
        off: true,
    });
});
