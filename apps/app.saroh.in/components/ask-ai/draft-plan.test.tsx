// @vitest-environment jsdom
/**
 * The plan card in the panel (DEC-308): several drafts from one message,
 * one Confirm for the ready rows, each confirmed on its own (the API
 * re-checks the role on each), Remove before it runs, a row that needs
 * the person opens its own card, Undo on a done row.
 */
import type { AskAiDraftCard, AskAiDraftResult } from "@saroh/api-contract";
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({
    confirmDraft: vi.fn(),
    undoDraft: vi.fn(),
    redraftDraft: vi.fn(),
    handOffDraft: vi.fn(),
}));
vi.mock("@/lib/ask-ai/panel-actions", () => actions);
vi.mock("@/lib/customers/actions", () => ({
    findCustomers: vi.fn(),
    readCustomerAttention: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next/link", () => ({
    default: ({
        href,
        children,
    }: {
        href: string;
        children: React.ReactNode;
    }) => <a href={href}>{children}</a>,
}));

import { forgetSettledDrafts } from "./draft-card";
import { DraftPlan } from "./draft-plan";

const draft = (
    id: string,
    over: Partial<AskAiDraftCard> = {},
): AskAiDraftCard => ({
    draftId: id,
    tool: "update_service",
    kind: "service",
    action: "edit",
    status: "drafted",
    targetId: `svc_${id}`,
    targetName: `Service ${id}`,
    fields: [{ field: "price", label: "Price", old: 500, new: 600 }],
    missing: [],
    refusal: null,
    note: null,
    expiresAt: "2999-01-01T00:00:00.000Z",
    ...over,
});
const done = (card: AskAiDraftCard): { ok: true; data: AskAiDraftResult } => ({
    ok: true,
    data: {
        outcome: "done",
        card: { ...card, status: "confirmed" },
        words: "Done.",
        canUndo: true,
        open: null,
    },
});

let root: Root;
let host: HTMLDivElement;
const button = (name: string | RegExp) =>
    Array.from(host.querySelectorAll("button")).find((b) =>
        typeof name === "string"
            ? b.textContent.trim() === name ||
              b.getAttribute("aria-label") === name
            : name.test(b.textContent),
    );
async function settle() {
    await act(async () => {
        for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
    });
}

beforeEach(() => {
    (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    vi.clearAllMocks();
});
afterEach(() => {
    forgetSettledDrafts();
    act(() => root.unmount());
    document.body.innerHTML = "";
});

describe("DraftPlan", () => {
    it("confirms each ready draft on its own, in order, and nothing before", async () => {
        const a = draft("a");
        const b = draft("b");
        actions.confirmDraft.mockImplementation((id: string) =>
            Promise.resolve(done(id === "a" ? a : b)),
        );
        const ids = () =>
            actions.confirmDraft.mock.calls.map((c: unknown[]) => c[0]);
        act(() => root.render(<DraftPlan cards={[a, b]} />));
        expect(host.textContent).toContain("2 things to do");
        expect(host.textContent).toContain(
            "Nothing is saved until you confirm.",
        );
        expect(actions.confirmDraft).not.toHaveBeenCalled();
        act(() => button("Confirm all 2")?.click());
        await settle();
        expect(ids()).toEqual(["a", "b"]);
        expect(host.textContent).toContain("2 of 2 done");
        expect(button("Undo")).toBeTruthy();
    });

    it("a removed row is never confirmed", async () => {
        const a = draft("a");
        const b = draft("b");
        actions.confirmDraft.mockResolvedValue(done(a));
        act(() => root.render(<DraftPlan cards={[a, b]} />));
        act(() =>
            button("Remove Change service · Service b from the plan")?.click(),
        );
        expect(host.textContent).not.toContain("Service b");
        act(() => button(/^Confirm/)?.click());
        await settle();
        expect(
            actions.confirmDraft.mock.calls.map((c: unknown[]) => c[0]),
        ).toEqual(["a"]);
    });

    it("a row that needs a field waits, with its own card in the row", () => {
        const a = draft("a");
        const b = draft("b", {
            tool: "create_product",
            kind: "product",
            action: "create",
            targetId: null,
            missing: [{ field: "price", label: "Price" }],
        });
        act(() => root.render(<DraftPlan cards={[a, b]} />));
        expect(host.textContent).toContain("1 ready · 1 needs you");
        expect(button("Confirm 1 ready")).toBeTruthy();
        expect(
            host.querySelector('input[aria-label="Price, needed"]'),
        ).toBeTruthy();
    });

    it("an Undo that was refused leaves the row done, and says why", async () => {
        const card = draft("a", { status: "confirmed", canUndo: true });
        actions.undoDraft.mockResolvedValue({
            ok: true,
            data: {
                outcome: "refused",
                card,
                words: "There's nothing to undo here.",
                canUndo: false,
                open: null,
            },
        });
        act(() => root.render(<DraftPlan cards={[card, draft("b")]} />));
        act(() => button("Undo")?.click());
        await settle();
        expect(host.textContent).toContain("There's nothing to undo here.");
        expect(host.textContent).toContain("Done · Service a");
        expect(button("Undo")).toBeUndefined();
    });

    it("a failed confirm leaves the row to try again; the others still go", async () => {
        const a = draft("a");
        const b = draft("b");
        actions.confirmDraft.mockImplementation((id: string) =>
            Promise.resolve(id === "a" ? { ok: false, error: "No." } : done(b)),
        );
        act(() => root.render(<DraftPlan cards={[a, b]} />));
        act(() => button("Confirm all 2")?.click());
        await settle();
        expect(actions.confirmDraft).toHaveBeenCalledTimes(2);
        expect(host.textContent).toContain("1 ready");
    });
});
