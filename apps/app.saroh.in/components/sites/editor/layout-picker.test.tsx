// @vitest-environment jsdom
import type { SectionType } from "@saroh/block-contract";
import { BLOCK_META, LOOKS } from "@saroh/block-contract";
import { act, useState } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { VariantField } from "@/components/sites/section-fields/variant-field";
import type { Section } from "@/lib/sites/service";

import {
    browseVariant,
    layoutGroups,
    needWords,
    unmetNeed,
} from "./layout-choices";
import { LayoutPicker } from "./layout-picker";

// The pictures are iframes of the blocks, drawn by the catalog's tests.
vi.mock("@/components/sites/blocks/block-thumbnail", () => ({
    BlockThumbnail: () => <span data-thumbnail="" />,
}));

let host: HTMLDivElement;
let root: Root;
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

const cards = () =>
    Array.from(
        host.querySelectorAll<HTMLButtonElement>("[data-layout-choice]"),
    );
const ids = () => cards().map((c) => c.dataset.layoutChoice);

describe("layout choices", () => {
    it("puts every block's recommended layouts first", () => {
        for (const type of Object.keys(BLOCK_META) as SectionType[]) {
            const { recommended, more } = layoutGroups(type);
            expect(recommended.length, type).toBeGreaterThan(0);
            expect(
                [...recommended, ...more].map((v) => v.id).sort(),
                type,
            ).toEqual(BLOCK_META[type].variants.map((v) => v.id).sort());
            expect(
                more.some((v) => v.recommended),
                type,
            ).toBe(false);
        }
    });

    it("draws a browse card in the look's own default, else the block's", () => {
        expect(browseVariant("hero")).toBe("centered");
        for (const look of Object.keys(LOOKS) as (keyof typeof LOOKS)[]) {
            const own = LOOKS[look].defaultVariants.hero;
            expect(browseVariant("hero", look)).toBe(own ?? "centered");
        }
    });

    it("says what a layout still needs, met by either field the contract takes", () => {
        expect(unmetNeed("hero", "split", { heading: "Hi" })).toBe("image");
        expect(needWords("image")).toBe("Needs a photo");
        expect(
            unmetNeed("hero", "split", { image: { src: "https://x/y.jpg" } }),
        ).toBeUndefined();
        expect(
            unmetNeed("hero", "split", { imageBrief: "A bright shop" }),
        ).toBeUndefined();
        expect(unmetNeed("hero", "centered", {})).toBeUndefined();
    });
});

describe("LayoutPicker", () => {
    it("lists the recommended first, the rest under More layouts", () => {
        act(() =>
            root.render(
                <LayoutPicker type="hero" value="centered" onPick={vi.fn()} />,
            ),
        );
        const { recommended, more } = layoutGroups("hero");
        expect(ids()).toEqual([...recommended, ...more].map((v) => v.id));
        expect(cards()[0].textContent).toContain("Recommended");
        expect(host.textContent).toContain("More layouts");
        expect(host.textContent).toContain("Layout");
    });

    it("picks a layout, and marks the one worn", () => {
        const onPick = vi.fn();
        act(() =>
            root.render(
                <LayoutPicker
                    type="gallery"
                    value="grid"
                    content={{}}
                    onPick={onPick}
                />,
            ),
        );
        const grid = cards().find((c) => c.dataset.layoutChoice === "grid");
        expect(grid?.getAttribute("aria-pressed")).toBe("true");
        const other = cards().find((c) => c.dataset.layoutChoice !== "grid");
        act(() => other?.click());
        expect(onPick).toHaveBeenCalledWith(other?.dataset.layoutChoice);
    });

    it("opens the field a layout needs instead of saving it", () => {
        const onPick = vi.fn();
        const onNeed = vi.fn();
        act(() =>
            root.render(
                <LayoutPicker
                    type="hero"
                    value="centered"
                    content={{ heading: "Hi" }}
                    onPick={onPick}
                    onNeed={onNeed}
                />,
            ),
        );
        const split = cards().find((c) => c.dataset.layoutChoice === "split");
        expect(split?.textContent).toContain("Needs a photo");
        act(() => split?.click());
        expect(onNeed).toHaveBeenCalledWith("image");
        expect(onPick).not.toHaveBeenCalled();
    });

    it("moves with the arrows, one tab stop, and Enter is the button's", () => {
        act(() =>
            root.render(
                <LayoutPicker type="hero" value="centered" onPick={vi.fn()} />,
            ),
        );
        const all = cards();
        const stops = all.filter((c) => c.tabIndex === 0);
        expect(stops.map((c) => c.dataset.layoutChoice)).toEqual(["centered"]);
        const from = all.findIndex(
            (c) => c.dataset.layoutChoice === "centered",
        );
        act(() => all[from].focus());
        const group = host.querySelector("[data-layout-picker]");
        act(() => {
            group?.dispatchEvent(
                new KeyboardEvent("keydown", {
                    key: "ArrowRight",
                    bubbles: true,
                }),
            );
        });
        expect(document.activeElement).toBe(all[(from + 1) % all.length]);
        act(() => {
            group?.dispatchEvent(
                new KeyboardEvent("keydown", { key: "Home", bubbles: true }),
            );
        });
        expect(document.activeElement).toBe(all[0]);
        expect(all[0].tagName).toBe("BUTTON");
        expect(all[0].getAttribute("type")).toBe("button");
    });
});

describe("the legacy inspector's Layout", () => {
    it("shows a stale layout id as the default, and saves cleanly once picked", () => {
        let current: Section = {
            key: "h",
            type: "hero",
            contractVersion: 2,
            content: { heading: "Hi", variant: "gone-in-a-newer-build" },
        };
        function Probe() {
            const [section, setSection] = useState(current);
            current = section;
            return <VariantField section={section} onChange={setSection} />;
        }
        act(() => root.render(<Probe />));
        const pressed = cards().filter(
            (c) => c.getAttribute("aria-pressed") === "true",
        );
        expect(pressed.map((c) => c.dataset.layoutChoice)).toEqual([
            "centered",
        ]);
        const answer = cards().find((c) => c.dataset.layoutChoice === "answer");
        act(() => answer?.click());
        expect((current.content as { variant?: string }).variant).toBe(
            "answer",
        );
    });
});
