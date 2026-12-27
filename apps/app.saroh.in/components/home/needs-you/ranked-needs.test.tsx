// @vitest-environment jsdom
/**
 * Needs you ranked across kinds (DEC-310, boards Home desk and phone): the
 * chips narrow it, Today / This week / Later split it, the advice folds,
 * Call only where a phone was sent, a chosen kind brings back its group's
 * buttons, and each row keeps its inline action.
 */
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ranked, ROWS } from "@/lib/home/cards.fixture";
import type { HomeChequesWaiting, HomeNeedGroup } from "@/lib/home/service";

import { RankedNeeds } from "./ranked-needs";
import type { InlineActions } from "./use-inline-actions";
import { useInlineActions } from "./use-inline-actions";

vi.mock("@/lib/api/http", () => ({}));
vi.mock("@saroh/ui/toast", () => ({
    showUndo: vi.fn(() => 1),
    showSuccess: vi.fn(),
    showError: vi.fn(),
    showWarning: vi.fn(),
    dismissToast: vi.fn(),
    settleUndo: (run: () => unknown) => run(),
}));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
    usePathname: () => "/",
}));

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

const BILLS: HomeNeedGroup = {
    kind: "BILLS",
    count: 4,
    late: 4,
    totals: null,
    oldest: null,
    rows: [],
    more: 0,
    href: "/billing/invoices?view=overdue",
    codes: [],
};

function Host(props: Partial<Parameters<typeof RankedNeeds>[0]>) {
    const actions: InlineActions = useInlineActions();
    return (
        <RankedNeeds
            rows={ROWS}
            groups={[BILLS]}
            actions={actions}
            unavailable={[]}
            next="Enjoy the quiet."
            {...props}
        />
    );
}

const draw = (props: Partial<Parameters<typeof RankedNeeds>[0]> = {}) =>
    act(() => root.render(<Host {...props} />));
const ids = () =>
    Array.from(
        host.querySelectorAll<HTMLAnchorElement>(
            "[data-need-row] a[href^='/x/']",
        ),
    ).map((a) => a.getAttribute("href")?.slice(3));
const chip = (kind: string) =>
    host.querySelector<HTMLButtonElement>(`[data-kind="${kind}"]`);

describe("RankedNeeds", () => {
    it("is Needs you in Today, This week and Later, advice folded", () => {
        draw();
        expect(host.querySelector("h2")?.textContent).toBe("Needs you");
        expect(host.textContent).toContain("7 things, most urgent first");
        expect(
            Array.from(host.querySelectorAll<HTMLElement>("h3")).map(
                (h) => h.textContent,
            ),
        ).toEqual(["Today · 2", "This week · 4", "Later · 1"]);
        expect(ids()).toEqual(["b1", "e1", "a1", "b2", "s1"]);
        const fold = host.querySelector<HTMLButtonElement>("[data-fold]");
        expect(fold?.textContent).toBe("Show 1 more · not urgent");
        act(() => fold?.click());
        expect(ids()).toContain("r1");
        expect(host.querySelector("[data-fold]")).toBeNull();
    });

    it("narrows to a kind, and brings back its group's buttons", () => {
        draw({ remindAll: () => <button type="button">Remind all</button> });
        expect(chip("ALL")?.getAttribute("aria-checked")).toBe("true");
        expect(chip("BILLS")?.textContent).toBe("Bills4");
        act(() => chip("BILLS")?.click());
        expect(chip("BILLS")?.getAttribute("aria-checked")).toBe("true");
        expect(ids()).toEqual(["b1", "b2"]);
        const bar = host.querySelector("[data-kind-actions='BILLS']");
        expect(bar?.textContent).toContain("Remind all");
        expect(bar?.textContent).toContain("See bills");
        act(() => chip("ALL")?.click());
        expect(ids()).toHaveLength(5);
    });

    it("with one kind and so no chips, still shows its group's buttons at a desk", () => {
        const bills = ROWS.filter((r) => r.kind === "BILLS");
        draw({
            rows: bills,
            remindAll: () => <button type="button">Remind all</button>,
        });
        expect(chip("ALL")).toBeNull();
        const bar = host.querySelector("[data-kind-actions='BILLS']");
        expect(bar?.textContent).toContain("Remind all");
        expect(bar?.textContent).toContain("See bills");
        draw({ rows: bills, layout: "phone" });
        expect(host.querySelector("[data-kind-actions]")).toBeNull();
    });

    it("offers Call only where the API sent a phone", () => {
        draw();
        const calls = host.querySelectorAll<HTMLAnchorElement>("[data-call]");
        expect(calls).toHaveLength(1);
        expect(calls[0].getAttribute("href")).toBe("tel:+442079460000");
        expect(calls[0].closest("[data-need-row]")?.textContent).toContain(
            "Row b1",
        );
    });

    it("keeps each row's inline action", () => {
        draw({
            rows: [
                ranked("o1", {
                    kind: "ORDERS",
                    inline: {
                        kind: "MARK_SENT",
                        label: "Mark sent",
                        confirm: "They see it is on its way.",
                        yes: "Mark sent",
                        done: "Marked sent",
                        sends: false,
                        undoable: true,
                        target: "o1",
                        person: null,
                        stage: "SHIPPED",
                    },
                }),
            ],
        });
        expect(host.textContent).toContain("Mark sent");
    });

    it("has no chips on a phone, and says when nothing needs you", () => {
        draw({ layout: "phone" });
        expect(chip("ALL")).toBeNull();
        draw({ rows: [] });
        expect(host.textContent).toContain("Nothing needs you.");
        expect(host.textContent).toContain("Enjoy the quiet.");
    });

    it("counts the cheques line in the chips it is listed under", () => {
        const cheques = {
            count: 2,
            href: "/billing/invoices?view=cheques",
        } as HomeChequesWaiting;
        draw({ cheques });
        expect(host.textContent).toContain("8 things");
        expect(chip("ALL")?.textContent).toBe("All8");
        expect(chip("BILLS")?.textContent).toBe("Bills5");
        // On a phone the line sits with the groups below: counted, not
        // drawn, unless it is the only thing.
        draw({ cheques, chequesBelow: true, layout: "phone" });
        expect(host.textContent).toContain("8 things");
        expect(host.textContent).not.toMatch(/cheque/i);
        draw({ rows: [], cheques, chequesBelow: true, layout: "phone" });
        expect(host.textContent).toMatch(/cheque/i);
        expect(host.textContent).not.toContain("Nothing needs you");
    });
});
