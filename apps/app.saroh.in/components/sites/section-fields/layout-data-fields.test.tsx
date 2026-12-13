// @vitest-environment jsdom
/**
 * The new layouts' inputs (U2, layout library plan): each shows only on
 * the block, and under the layout, that reads its field, and writes the
 * field as the contract stores it.
 */
import { act, useState } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Section } from "@/lib/sites/service";

import { SectionFields } from "./index";

vi.mock("@/components/shared/fields/media-picker", () => ({
    MediaPicker: ({ label }: { label?: string }) => (
        <button type="button">{label ?? "Upload a photo…"}</button>
    ),
}));
vi.mock("@/components/sites/selling-sections/use-grid-catalogue", () => ({
    useGridCatalogue: () => ({
        status: "ready",
        products: [
            { id: "p_1", name: "Darjeeling", status: "PUBLISHED" },
            { id: "p_2", name: "Assam", status: "PUBLISHED" },
        ],
        collections: [],
    }),
}));
vi.mock("@/lib/staff/team-picker-read", () => ({}));
vi.mock("@/lib/staff/actions", () => ({ setTeamPage: vi.fn() }));
vi.mock("@/lib/sites/actions", () => ({
    listGridCatalogue: vi.fn(),
    listPlansForCompare: vi.fn(() => new Promise(() => undefined)),
}));

(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLDivElement;
let draft: Section;
beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
});
afterEach(() => {
    act(() => root.unmount());
    host.remove();
});

function Harness({ start }: { start: Section }) {
    const [section, setSection] = useState<Section>(start);
    return (
        <SectionFields
            section={section}
            pages={[]}
            services={{ status: "ready", services: [] }}
            variant={false}
            onChange={(next) => {
                draft = next;
                setSection(next);
            }}
        />
    );
}

const show = (type: string, content: Record<string, unknown>) => {
    const start = { type, contractVersion: 1, content } as unknown as Section;
    draft = start;
    act(() =>
        root.render(<Harness key={JSON.stringify(start)} start={start} />),
    );
};
const text = () => host.textContent;
const content = () =>
    (draft as unknown as { content: Record<string, unknown> }).content;

const FEATURES = { items: [{ title: "Bought by taste" }] };
const FAQ = { items: [{ question: "Ship?", answer: "Yes." }] };
const QUOTES = { items: [{ quote: "Lovely.", name: "Sam" }] };
const FORM = { fields: [{ name: "email", label: "Email", type: "email" }] };

describe("the new layouts' inputs (U2)", () => {
    it.each([
        ["cta", { label: "Go", href: "/" }, "photo", "Behind the button"],
        ["testimonials", QUOTES, "photo", "Beside the quote"],
        ["enquiry", FORM, "photo", "Behind the form"],
        ["enquiry", FORM, "reason", "Line over the reasons"],
        ["booking", {}, "photo", "Beside the next open times"],
        ["plans", {}, "club", "Beside the featured plan"],
        ["faq", FAQ, "split", "Show ways to ask"],
        ["person", { name: "Meera" }, "statement", "A line under the heading"],
        [
            "projects",
            { items: [{ title: "Lobby flowers" }] },
            "caseRows",
            "Client",
        ],
        ["features", FEATURES, "band", "Button under the points"],
    ])("%s shows its field under %s only", (type, c, variant, words) => {
        show(type, c);
        expect(text()).not.toContain(words);
        show(type, { ...c, variant });
        expect(text()).toContain(words);
    });

    it.each([
        ["grid", true, false],
        ["list", true, false],
        ["steps", false, true],
        ["band", false, true],
        ["facts", false, false],
    ])(
        "Highlights %s shows icons: %s, the button: %s, as its layout draws them",
        (variant, icons, button) => {
            show("features", { ...FEATURES, variant });
            expect(host.querySelector('[aria-label="Leaf"]') !== null).toBe(
                icons,
            );
            expect(text().includes("Button under the points")).toBe(button);
        },
    );

    it("picks a shelf's products into panel.productIds", () => {
        show("hero", { heading: "Bouquets" });
        expect(text()).not.toContain("Pick the products");
        show("hero", { heading: "Bouquets", panel: { kind: "shelf" } });
        expect(text()).toContain("Pick the products");
    });

    it("writes a FAQ's switch as true or absent, never false", () => {
        show("faq", { ...FAQ, variant: "split" });
        const toggle = () =>
            act(() =>
                host.querySelector<HTMLButtonElement>("[role=switch]")?.click(),
            );
        toggle();
        expect(content().showAsk).toBe(true);
        toggle();
        expect(content().showAsk).toBeUndefined();
    });
});
