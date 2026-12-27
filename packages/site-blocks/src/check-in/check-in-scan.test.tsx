/** What a member reads when a check-in doesn't go through, or their plan is paused. */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TEST_RELEASE_MESSAGE } from "../test-release/words";
import { CheckInScan } from "./check-in-scan";
import type { CheckInResult, ScanAnswer } from "./types";

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const ANSWER: ScanAnswer = {
    state: "visit",
    business: "Iron Yard",
    firstName: "Neha",
    timezone: "Asia/Kolkata",
    at: "2026-12-22T01:22:00Z",
    class: null,
    choices: [],
    standing: null,
    visitsThisMonth: null,
    page: {
        greeting: true,
        classToday: true,
        daysLeft: true,
        visitsThisMonth: true,
        messageOn: false,
        message: "",
    },
};

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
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
    host.remove();
});

async function scan(result: CheckInResult, presses = 1) {
    act(() =>
        root.render(
            <CheckInScan
                first={ANSWER}
                keys={{ k: "x" }}
                api={{
                    checkIn: () => Promise.resolve(result),
                    signOut: vi.fn(),
                }}
            />,
        ),
    );
    for (let i = 0; i < presses; i++) {
        const button = Array.from(host.querySelectorAll("button")).find((b) =>
            ["Check in", "Try again"].includes(b.textContent),
        );
        await act(async () => {
            button?.click();
            await Promise.resolve();
        });
    }
    return host.textContent;
}

describe("a check-in that didn't go through", () => {
    it("blames the connection only when it was the connection", async () => {
        expect(await scan({ ok: false, reason: "offline" })).toContain(
            "lost its connection",
        );
    });

    it("says to wait after too many tries, however often it is pressed", async () => {
        const text = await scan({ ok: false, reason: "busy" }, 4);
        expect(text).toContain("Too many tries. Wait a minute");
        expect(text).not.toMatch(/connection|offline|couldn't reach/i);
    });

    it("says a test release saves nothing, with nothing to retry", async () => {
        const text = await scan({ ok: false, reason: "test-release" });
        expect(text).toContain(TEST_RELEASE_MESSAGE);
        expect(text).not.toMatch(/connection|Try again/);
    });
});

describe("a paused plan", () => {
    const paused = (until: string | null) =>
        ({ kind: "PAUSED", name: "Monthly", until }) as const;

    it("refused: paused until when, and how to resume, never ended", async () => {
        const text = await scan({
            ok: true,
            answer: {
                ...ANSWER,
                state: "refused",
                standing: paused("2027-01-03T18:30:00Z"),
            },
        });
        expect(text).toContain("Your plan is paused until 4 Jan");
        expect(text).toContain("Resume");
        expect(text).not.toMatch(/ended|renew/i);
        expect(host.querySelector('a[href="/account/plan"]')).not.toBeNull();
    });

    it("let in: the visit is saved, and the plan is paused", async () => {
        const text = await scan({
            ok: true,
            answer: { ...ANSWER, state: "ended", standing: paused(null) },
        });
        expect(text).toContain("Your plan is paused");
        expect(text).toContain("Your visit is saved");
        expect(text).not.toMatch(/ended|renew/i);
    });
});
