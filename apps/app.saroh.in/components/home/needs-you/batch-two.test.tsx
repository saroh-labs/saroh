// @vitest-environment jsdom
/**
 * Home's second batch on Needs you (DEC-307): a booking request's Confirm
 * (held ten seconds, as a message is, owner 20 Dec) and Turn down, Send
 * prices filling the reply, Snooze till tomorrow with Undo, "N of M done
 * today" with its list, Undo until midnight there and its refusals said
 * in the API's words, and Reorder on a stock row.
 */
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ranked } from "@/lib/home/cards.fixture";
import type {
    HomeDoneToday,
    HomeInline,
    HomeRankedNeed,
} from "@/lib/home/service";

import { RankedNeeds } from "./ranked-needs";
import { useInlineActions } from "./use-inline-actions";

const calls = vi.hoisted(() => ({
    confirmBooking: vi.fn(),
    turnDownBooking: vi.fn(),
    undoBooking: vi.fn(),
    replyAction: vi.fn(),
    snoozeNeed: vi.fn(),
    unsnoozeNeed: vi.fn(),
    recordDone: vi.fn(),
    removeDone: vi.fn(),
    readPriceReply: vi.fn(),
    toast: {
        showUndo: vi.fn((_text: string, _undo: () => unknown) => 1),
        showSuccess: vi.fn(),
        showError: vi.fn(),
        showWarning: vi.fn(),
        dismissToast: vi.fn(),
    },
}));

vi.mock("@/lib/api/http", () => ({}));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
    usePathname: () => "/",
    unstable_rethrow: () => undefined,
}));
vi.mock("@saroh/ui/toast", () => ({
    ...calls.toast,
    settleUndo: (run: () => unknown) => run(),
}));
vi.mock("@/lib/services/actions", () => ({
    confirmBooking: calls.confirmBooking,
    turnDownBooking: calls.turnDownBooking,
    undoBooking: calls.undoBooking,
}));
vi.mock("@/lib/customer-workspace/actions", () => ({
    replyAction: calls.replyAction,
}));
vi.mock("@/lib/home/actions", () => ({
    snoozeNeed: calls.snoozeNeed,
    unsnoozeNeed: calls.unsnoozeNeed,
    recordDone: calls.recordDone,
    removeDone: calls.removeDone,
    readPriceReply: calls.readPriceReply,
}));

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
    (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.useFakeTimers();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    for (const fn of [
        calls.confirmBooking,
        calls.turnDownBooking,
        calls.undoBooking,
        calls.replyAction,
        calls.snoozeNeed,
        calls.unsnoozeNeed,
        calls.recordDone,
        calls.removeDone,
        calls.readPriceReply,
        ...Object.values(calls.toast),
    ])
        fn.mockReset();
    calls.toast.showUndo.mockReturnValue(1);
    calls.recordDone.mockImplementation(
        (input: { action: string; needId: string; label: string }) =>
            Promise.resolve({
                ok: true,
                data: {
                    id: `d-${input.needId}`,
                    recordId: "x",
                    doneAt: "2026-12-20T10:00:00.000Z",
                    ...input,
                },
            }),
    );
});
afterEach(() => {
    act(() => root.unmount());
    document.body.innerHTML = "";
    vi.useRealTimers();
});

function Host({
    rows,
    doneToday,
}: {
    rows: HomeRankedNeed[];
    doneToday?: HomeDoneToday;
}) {
    const actions = useInlineActions();
    return (
        <RankedNeeds
            rows={rows}
            groups={null}
            actions={actions}
            unavailable={[]}
            next="Enjoy the quiet."
            doneToday={doneToday}
        />
    );
}

const draw = (rows: HomeRankedNeed[], doneToday?: HomeDoneToday) =>
    act(() => root.render(<Host rows={rows} doneToday={doneToday} />));

async function settle() {
    await act(async () => {
        for (let i = 0; i < 8; i++) await Promise.resolve();
    });
}

async function holdEnds() {
    act(() => {
        vi.advanceTimersByTime(10_000);
    });
    await settle();
}

const rowOf = (text: string) => {
    const found = Array.from(
        host.querySelectorAll<HTMLElement>("[data-need-row]"),
    ).find((r) => r.textContent.includes(text));
    if (!found) throw new Error(`no row with ${text}`);
    return found;
};
const buttonIn = (el: ParentNode, name: string) => {
    const found = Array.from(el.querySelectorAll("button")).find(
        (b) => b.textContent === name,
    );
    if (!found) throw new Error(`no button ${name}`);
    return found;
};
const click = (el: HTMLElement) => act(() => el.click());

function inline(over: Partial<HomeInline> & Pick<HomeInline, "kind">) {
    return {
        label: "Do it",
        confirm: "This does it.",
        yes: "Do it",
        done: "Done",
        sends: true,
        undoable: false,
        target: "t1",
        person: null,
        ...over,
    } satisfies HomeInline;
}

const REQUEST = ranked("APPOINTMENTS_BOOKING_REQUESTS:bk1", {
    code: "APPOINTMENTS_BOOKING_REQUESTS",
    kind: "REQUESTS",
    title: "Haircut",
    tone: "due",
    tag: "Wants to book",
    snoozable: true,
    inline: inline({
        kind: "CONFIRM",
        label: "Confirm",
        confirm: "This confirms Asha's Haircut. Asha is told it's booked.",
        yes: "Confirm",
        done: "Confirmed",
        undoable: true,
        target: "bk1",
        person: "Asha",
    }),
    second: inline({
        kind: "TURN_DOWN",
        label: "Turn down",
        yes: "Turn down",
        done: "Turned down",
        target: "bk1",
        person: "Asha",
    }),
});

const ENQUIRY = ranked("CRM_UNANSWERED_MESSAGES:c1", {
    code: "CRM_UNANSWERED_MESSAGES",
    kind: "ENQUIRIES",
    title: "Rohan asked about prices",
    tone: "due",
    snoozable: true,
    inline: inline({
        kind: "REPLY",
        label: "Reply",
        yes: "Send reply",
        done: "Reply sent",
        target: "c1",
        person: "Rohan",
    }),
    second: inline({
        kind: "SEND_PRICES",
        label: "Send prices",
        yes: "Open reply",
        done: "Prices sent",
        target: "c1",
        person: "Rohan",
    }),
});

const LOW = ranked("COMMERCE_STOCK_LOW:p1", {
    code: "COMMERCE_STOCK_LOW",
    kind: "STOCK",
    title: "Rose oil",
    tone: "info",
    snoozable: true,
    link: {
        label: "Reorder",
        href: "/commerce/stock?product=p1&record=received",
    },
});

const LATE_BILL = ranked("PAYMENTS_OVERDUE_INVOICES:i1", {
    title: "Overdue from Farah",
    snoozable: false,
});

describe("a booking request on Needs you", () => {
    it("is a Request row with Confirm and Turn down", () => {
        draw([REQUEST]);
        const row = rowOf("Haircut");
        expect(row.textContent).toContain("Request");
        expect(row.textContent).toContain("Wants to book");
        buttonIn(row, "Confirm");
        buttonIn(row, "Turn down");
    });

    it("Confirm waits ten seconds with Undo, then confirms and counts in done today", async () => {
        calls.confirmBooking.mockResolvedValue({ ok: true, data: {} });
        draw([REQUEST], { count: 0, total: 1, items: [] });
        click(buttonIn(rowOf("Haircut"), "Confirm"));
        click(buttonIn(rowOf("Haircut"), "Confirm"));
        expect(calls.confirmBooking).not.toHaveBeenCalled();
        expect(calls.toast.showUndo.mock.calls[0]?.[0]).toBe(
            "Confirming in 10 seconds",
        );
        await holdEnds();
        expect(calls.confirmBooking).toHaveBeenCalledWith("bk1");
        expect(calls.recordDone).toHaveBeenCalledWith(
            expect.objectContaining({
                action: "CONFIRM",
                needId: REQUEST.id,
                recordId: "bk1",
                label: "Confirmed · Haircut",
            }),
        );
        await settle();
        expect(host.textContent).toContain("1 of 1 done today");
        // No Undo once written: the customer was told.
        expect(rowOf("Haircut").textContent).not.toContain("Undo");
    });

    it("Undo in the ten seconds confirms nothing", async () => {
        draw([REQUEST]);
        click(buttonIn(rowOf("Haircut"), "Confirm"));
        click(buttonIn(rowOf("Haircut"), "Confirm"));
        click(buttonIn(rowOf("Haircut"), "Undo"));
        await holdEnds();
        expect(calls.confirmBooking).not.toHaveBeenCalled();
        expect(calls.recordDone).not.toHaveBeenCalled();
    });
});

describe("Send prices", () => {
    it("fills the reply with the API's draft for the person to check, and sends nothing", async () => {
        calls.readPriceReply.mockResolvedValue({
            ok: true,
            data: { text: "Hi Rohan, Haircut ₹500.", services: 1 },
        });
        draw([ENQUIRY]);
        click(buttonIn(rowOf("Rohan"), "Send prices"));
        await settle();
        expect(calls.readPriceReply).toHaveBeenCalledWith("c1");
        const box = rowOf("Rohan").querySelector("textarea");
        expect(box?.value).toBe("Hi Rohan, Haircut ₹500.");
        expect(calls.replyAction).not.toHaveBeenCalled();
    });

    it("says so when the prices can't be read", async () => {
        calls.readPriceReply.mockResolvedValue({
            ok: false,
            error: "Customer not found",
        });
        draw([ENQUIRY]);
        click(buttonIn(rowOf("Rohan"), "Send prices"));
        await settle();
        expect(calls.toast.showError).toHaveBeenCalledWith(
            "The prices couldn't be read.",
            "Customer not found",
        );
        expect(rowOf("Rohan").querySelector("textarea")).toBeNull();
    });
});

describe("Snooze till tomorrow", () => {
    it("is offered on snoozable rows only, never on late money", () => {
        draw([REQUEST, LATE_BILL]);
        expect(rowOf("Haircut").querySelector("[data-snooze]")).not.toBeNull();
        expect(rowOf("Farah").querySelector("[data-snooze]")).toBeNull();
    });

    it("hides the row, with Undo on the toast bringing it back", async () => {
        calls.snoozeNeed.mockResolvedValue({
            ok: true,
            data: { needId: REQUEST.id, until: "2099-01-01T00:30:00.000Z" },
        });
        calls.unsnoozeNeed.mockResolvedValue({ ok: true, data: {} });
        draw([REQUEST, LATE_BILL]);
        click(
            rowOf("Haircut").querySelector<HTMLElement>("[data-snooze]") ??
                host,
        );
        await settle();
        expect(calls.snoozeNeed).toHaveBeenCalledWith(REQUEST.id);
        expect(host.textContent).not.toContain("Haircut");
        const [text, undo] = calls.toast.showUndo.mock.calls[0] ?? [
            "",
            () => undefined,
        ];
        expect(text).toBe("Snoozed till tomorrow");
        await act(async () => {
            await undo();
        });
        expect(calls.unsnoozeNeed).toHaveBeenCalledWith(REQUEST.id);
        expect(host.textContent).toContain("Haircut");
    });
});

describe("done today", () => {
    const TODAY: HomeDoneToday = {
        count: 2,
        total: 5,
        items: [
            {
                id: "d1",
                action: "OUTCOME",
                needId: "APPOINTMENTS_TODAY:bk9",
                recordId: "bk9",
                label: "Asha came · Haircut",
                doneAt: "2026-12-20T09:00:00.000Z",
            },
            {
                id: "d2",
                action: "CONFIRM",
                needId: "APPOINTMENTS_BOOKING_REQUESTS:bk8",
                recordId: "bk8",
                label: "Confirmed · Massage",
                doneAt: "2026-12-20T08:00:00.000Z",
            },
        ],
    };
    const list = () => {
        click(buttonIn(host, "See what's done"));
        return Array.from(
            host.querySelectorAll<HTMLElement>("[data-done-item]"),
        );
    };

    it("says N of M with a bar, and lists what was done", () => {
        draw([REQUEST], TODAY);
        expect(host.textContent).toContain("2 of 5 done today");
        expect(
            host
                .querySelector('[role="progressbar"]')
                ?.getAttribute("aria-valuenow"),
        ).toBe("2");
        expect(list().map((li) => li.textContent)).toEqual([
            expect.stringContaining("Asha came · Haircut"),
            expect.stringContaining("Confirmed · Massage"),
        ]);
    });

    it("offers Undo until midnight on Came, never on a Confirm", () => {
        draw([REQUEST], TODAY);
        const [came, confirmed] = list();
        buttonIn(came, "Undo");
        expect(confirmed.querySelector("button")).toBeNull();
    });

    it("shows nothing for an API that sends no done today", () => {
        draw([REQUEST]);
        expect(host.querySelector("[data-done-today]")).toBeNull();
    });

    it("an undone Came leaves the list", async () => {
        calls.undoBooking.mockResolvedValue({ ok: true, data: {} });
        calls.removeDone.mockResolvedValue({ ok: true, data: {} });
        draw([REQUEST], TODAY);
        click(buttonIn(list()[0], "Undo"));
        await settle();
        expect(calls.undoBooking).toHaveBeenCalledWith("bk9", "OUTCOME");
        expect(calls.removeDone).toHaveBeenCalledWith("d1");
        expect(host.textContent).toContain("1 of 5 done today");
    });

    it("a refused undo says why, in plain words, and stays", async () => {
        calls.undoBooking.mockResolvedValue({
            ok: false,
            error: "It can be undone only on the day it was done. Change the booking instead.",
        });
        draw([REQUEST], TODAY);
        click(buttonIn(list()[0], "Undo"));
        await settle();
        expect(calls.toast.showError).toHaveBeenCalledWith(
            "That couldn't be undone.",
            "It can be undone only on the day it was done. Change the booking instead.",
        );
        expect(calls.removeDone).not.toHaveBeenCalled();
        expect(host.textContent).toContain("2 of 5 done today");
    });
});

describe("Reorder", () => {
    it("is a link on the stock row to record stock coming in", () => {
        draw([LOW]);
        const link = Array.from(rowOf("Rose oil").querySelectorAll("a")).find(
            (a) => a.textContent === "Reorder",
        );
        expect(link?.getAttribute("href")).toBe(
            "/commerce/stock?product=p1&record=received",
        );
        // Add stock steps aside for it.
        expect(rowOf("Rose oil").textContent).not.toContain("Add stock");
    });
});
