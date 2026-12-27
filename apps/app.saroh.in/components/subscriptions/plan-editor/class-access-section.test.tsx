// @vitest-environment jsdom
/**
 * "Classes it includes" (DEC-315): chosen classes are saved once one is
 * ticked, never as a plan that includes nothing.
 */
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PlanAccessView } from "@/lib/batches/types";

import { ClassAccessSection } from "./class-access-section";

const h = vi.hoisted(() => ({
    query: {} as { data?: unknown; isError: boolean; refetch: () => void },
    save: vi.fn(),
}));
vi.mock("@/lib/batches/use-batches", () => ({
    usePlanAccess: () => h.query,
    useSavePlanAccess: () => ({ mutateAsync: h.save }),
}));
vi.mock("@saroh/ui/toast", () => ({ showError: vi.fn(), showUndo: vi.fn() }));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn() }),
}));

const VIEW: PlanAccessView = {
    access: "ALL",
    classesPerMonth: null,
    serviceIds: [],
    batchIds: [],
    classes: [{ id: "yoga", name: "Morning yoga" }],
    batches: [{ id: "b1", name: "Evening batch" }],
    canEdit: true,
};

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
    (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    h.save.mockReset().mockResolvedValue({ ok: true });
    h.query = { data: VIEW, isError: false, refetch: vi.fn() };
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
});

afterEach(() => {
    act(() => root.unmount());
    host.remove();
});

const draw = () => act(() => root.render(<ClassAccessSection planId="p1" />));

async function press(role: string, name: string) {
    const el = Array.from(
        host.querySelectorAll<HTMLElement>(
            `[role="${role}"], input[type="${role}"]`,
        ),
    ).find((x) =>
        (x.closest("label") ?? x.parentElement ?? x).textContent.includes(name),
    );
    if (!el) throw new Error(`No ${role} ${name}`);
    await act(async () => {
        el.click();
        await Promise.resolve();
    });
}

const HOLDS = "Tick at least one class or batch.";

describe("the classes a plan includes", () => {
    it("holds 'Chosen' until a class is ticked, and says so", async () => {
        draw();
        await press("radio", "Chosen classes and batches");
        expect(h.save).not.toHaveBeenCalled();
        expect(host.textContent).toContain(HOLDS);
        await press("checkbox", "Morning yoga");
        expect(h.save).toHaveBeenCalledWith({
            planId: "p1",
            access: "CHOSEN",
            serviceIds: ["yoga"],
            batchIds: [],
        });
        expect(host.textContent).not.toContain(HOLDS);
    });

    it("keeps the last tick on the plan when it is taken off", async () => {
        h.query.data = { ...VIEW, access: "CHOSEN", serviceIds: ["yoga"] };
        draw();
        await press("checkbox", "Morning yoga");
        expect(h.save).not.toHaveBeenCalled();
        expect(host.textContent).toContain(HOLDS);
    });

    it("says a read that failed", () => {
        h.query = { isError: true, refetch: vi.fn() };
        draw();
        expect(host.textContent).toContain(
            "Couldn't load the classes it includes.",
        );
    });
});
