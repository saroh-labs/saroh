// @vitest-environment jsdom
/**
 * A booking request's card on its page (DEC-307): Confirm is held ten
 * seconds, as anything that tells a customer is, and Turn down opens the
 * booking's own cancel.
 */
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const confirmBooking = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/http", () => ({}));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("@/lib/services/actions", () => ({ confirmBooking }));

import type { HeldResult } from "@/components/shared/undo/use-hold";

import { RequestCard } from "./request-card";

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
    (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
});
afterEach(() => {
    act(() => root.unmount());
    document.body.innerHTML = "";
});

const button = (name: string) => {
    const b = Array.from(host.querySelectorAll("button")).find(
        (x) => x.textContent === name,
    );
    if (!b) throw new Error(`no ${name}`);
    return b;
};

describe("the request card", () => {
    it("Confirm goes through the held send, and the write is the confirm", async () => {
        confirmBooking.mockResolvedValue({ ok: true, data: {} });
        const send =
            vi.fn<
                (
                    key: string,
                    options: { soon?: string; run: () => Promise<HeldResult> },
                ) => void
            >();
        const onTurnDown = vi.fn();
        act(() =>
            root.render(
                <RequestCard
                    bookingId="bk1"
                    first="Asha"
                    held={false}
                    send={send}
                    onTurnDown={onTurnDown}
                />,
            ),
        );
        expect(host.textContent).toContain("Asha asked for this time.");
        act(() => button("Confirm").click());
        expect(confirmBooking).not.toHaveBeenCalled();
        expect(send).toHaveBeenCalledTimes(1);
        const [key, options] = send.mock.calls[0];
        expect(key).toBe("confirm-booking:bk1");
        expect(options.soon).toBe("Confirming in 10 seconds");
        await expect(options.run()).resolves.toEqual({ ok: true });
        expect(confirmBooking).toHaveBeenCalledWith("bk1");
        act(() => button("Turn down").click());
        expect(onTurnDown).toHaveBeenCalled();
    });

    it("while held, says so and offers nothing to press twice", () => {
        act(() =>
            root.render(
                <RequestCard
                    bookingId="bk1"
                    first="Asha"
                    held
                    send={vi.fn()}
                    onTurnDown={vi.fn()}
                />,
            ),
        );
        expect(host.querySelector("button")).toBeNull();
        expect(host.textContent).toContain("Confirming.");
    });
});
