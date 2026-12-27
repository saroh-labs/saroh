// @vitest-environment jsdom
/**
 * What the detail's Cancel and Keep it going say: the end is the day paid
 * up to, and keeping a paused one never offers an Undo, which would cancel
 * it at once.
 */
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { Subscription } from "@/lib/subscriptions/service";

import { useSubscriptionActions } from "./use-subscription-actions";

const actions = vi.hoisted(() => ({
    cancelPlanChange: vi.fn(),
    cancelSubscription: vi.fn(),
    changePlan: vi.fn(),
    keepSubscription: vi.fn(),
    pauseSubscription: vi.fn(),
    resumeSubscription: vi.fn(),
    retrySubscription: vi.fn(),
    skipCollection: vi.fn(),
    unskipCollection: vi.fn(),
}));
vi.mock("@/lib/subscriptions/actions", () => actions);
vi.mock("@/lib/invoices/link-actions", () => ({ newPayLink: vi.fn() }));
vi.mock("@/lib/gst-rates/actions", () => ({ saveGstRates: vi.fn() }));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}));
const toast = vi.hoisted(() => ({
    showSuccess: vi.fn(),
    showError: vi.fn(),
    showUndo: vi.fn(),
}));
vi.mock("@saroh/ui/toast", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ...toast,
}));
const send = vi.hoisted(() => vi.fn());
vi.mock("@/components/shared/undo/use-hold", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useHold: () => ({ send }),
}));

const SUB = {
    id: "sub_1",
    status: "ACTIVE",
    plan: { id: "pl_silver", name: "Silver monthly" },
    contact: { id: "c_asha", name: "Asha Rao", email: "asha@example.com" },
    timezone: "Asia/Kolkata",
    currentPeriodEnd: "2026-11-03T18:30:00.000Z",
    paidUpTo: "2026-12-03T18:30:00.000Z",
    nextRenewalAt: "2026-11-03T18:30:00.000Z",
    endsAt: null,
    pendingPlan: null,
} as unknown as Subscription;

function Harness({ sub }: { sub: Subscription }) {
    const { cancel, keep } = useSubscriptionActions(
        sub,
        [],
        new Date("2026-10-12T06:30:00.000Z"),
        () => undefined,
    );
    return (
        <>
            <button type="button" onClick={() => cancel("periodEnd")}>
                Cancel
            </button>
            <button type="button" onClick={keep}>
                Keep
            </button>
        </>
    );
}

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
    (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    vi.clearAllMocks();
    actions.keepSubscription.mockResolvedValue({ ok: true });
});

afterEach(() => {
    act(() => root.unmount());
    host.remove();
});

async function press(sub: Subscription, at: number) {
    act(() => root.render(<Harness sub={sub} />));
    await act(async () => {
        host.querySelectorAll("button")[at].click();
        await Promise.resolve();
    });
}

it("a cancel names the day paid up to, past a next period already paid", async () => {
    await press(SUB, 0);
    expect(send).toHaveBeenCalledWith(
        "cancel-subscription:sub_1",
        expect.objectContaining({
            description: "It ends on 4 Dec.",
            sentDescription: "It ends on 4 Dec.",
        }),
    );
});

it("keeping a running one can be undone; a paused one says it stays paused", async () => {
    await press(SUB, 1);
    expect(toast.showUndo).toHaveBeenCalledWith(
        "It keeps renewing.",
        expect.any(Function),
    );
    toast.showUndo.mockReset();
    await press({ ...SUB, status: "PAUSED" }, 1);
    expect(toast.showUndo).not.toHaveBeenCalled();
    expect(toast.showSuccess).toHaveBeenCalledWith(
        "It no longer ends. It stays paused.",
    );
});
