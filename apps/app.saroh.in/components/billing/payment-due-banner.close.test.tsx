// @vitest-environment jsdom
/**
 * DEC-290: a closed card-expiry banner stays closed for the person on every
 * device. Closing hides it at once and keeps it on the account; a write
 * that fails keeps the local close and is tried again on the next load.
 */
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { closedKey, PaymentDueBanner } from "./payment-due-banner";

const closeBannerAction = vi.hoisted(() => vi.fn());
vi.mock("@/lib/saroh-billing/banner-closed-actions", () => ({
    closeBannerAction,
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("@/lib/saroh-billing/plans-shown", () => ({ plansShown: () => true }));

const KEY = "card-expiring:mandate_1:2027-01-08";
const WORDS = "Your card expires before 8 Jan 2027.";

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
    (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    window.localStorage.clear();
    closeBannerAction.mockReset();
    closeBannerAction.mockResolvedValue({ ok: true, data: { closed: [KEY] } });
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
});

afterEach(() => {
    act(() => root.unmount());
    host.remove();
});

function draw(over: { closeKey?: string; closed?: boolean } = {}) {
    act(() => {
        root.render(
            <PaymentDueBanner
                why="cardExpiring"
                words={WORDS}
                action="setUp"
                closeKey={KEY}
                {...over}
                at="desk"
            />,
        );
    });
}

const closeButton = () =>
    host.querySelector<HTMLButtonElement>('button[aria-label="Close"]');

describe("the card-expiry banner's close (DEC-290)", () => {
    it("closing hides it here at once and keeps it on the account", () => {
        draw();
        expect(host.textContent).toContain(WORDS);
        act(() => closeButton()?.click());
        expect(host.textContent).toBe("");
        expect(window.localStorage.getItem(must(closedKey(KEY)))).toBe("1");
        expect(closeBannerAction).toHaveBeenCalledWith(KEY);
    });

    it("device B, its storage empty: hidden when the account has the key, no write", () => {
        draw({ closed: true });
        expect(host.textContent).toBe("");
        expect(closeBannerAction).not.toHaveBeenCalled();
    });

    it("a new renewal day is a new key: shown again", () => {
        window.localStorage.setItem(must(closedKey(KEY)), "1");
        draw({ closeKey: "card-expiring:mandate_1:2027-02-08" });
        expect(host.textContent).toContain(WORDS);
    });

    it("a failed write keeps the local close, quietly, and the next load tries again", () => {
        closeBannerAction.mockRejectedValue(new Error("offline"));
        draw();
        act(() => closeButton()?.click());
        expect(host.textContent).toBe("");
        expect(closeBannerAction).toHaveBeenCalledTimes(1);

        // The next load: closed here, the account still doesn't say so.
        act(() => root.unmount());
        root = createRoot(host);
        closeBannerAction.mockResolvedValue({ ok: false, error: "x" });
        draw();
        expect(host.textContent).toBe("");
        expect(closeBannerAction).toHaveBeenCalledTimes(2);
    });
});

function must<T>(v: T | null): T {
    if (v === null) throw new Error("missing");
    return v;
}
