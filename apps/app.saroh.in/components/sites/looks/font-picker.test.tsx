// @vitest-environment jsdom
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BrandInline } from "./brand-picker";
import { FONT_NOT_READY, FontPicker } from "./font-picker";

/**
 * Any free Google Font for a role (DEC-295): search, a category filter,
 * the pairs' families on top, the keyboard, and a family still being
 * fetched said as such.
 */

let host: HTMLDivElement;
let root: Root;
const chosen: (string | null)[] = [];
const prepare = vi.fn((family: string) =>
    Promise.resolve({ ready: family !== "Lora", files: null }),
);

beforeEach(() => {
    (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    // cmdk measures and scrolls; jsdom does neither.
    (globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
        observe() {
            // Nothing to measure in jsdom.
        }
        unobserve() {
            // Nothing observed.
        }
        disconnect() {
            // Nothing observed.
        }
    };
    Element.prototype.scrollIntoView = vi.fn();
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    chosen.length = 0;
    prepare.mockClear();
});
afterEach(() => {
    act(() => root.unmount());
    host.remove();
});

async function draw(value?: string) {
    act(() => {
        root.render(
            <BrandInline.Provider value>
                <FontPicker
                    label="Headings"
                    value={value}
                    presets={["Fraunces", "Newsreader"]}
                    onChoose={(f) => chosen.push(f)}
                    prepare={prepare}
                />
            </BrandInline.Provider>,
        );
    });
    // The catalogue loads on first show.
    await vi.waitFor(() => {
        expect(families().length).toBeGreaterThan(10);
    });
}

function families(): (string | null)[] {
    return Array.from(host.querySelectorAll("[data-font-family]")).map((e) =>
        e.getAttribute("data-font-family"),
    );
}

function search(): HTMLInputElement {
    const input = host.querySelector<HTMLInputElement>(
        'input[aria-label="Search fonts"]',
    );
    if (!input) throw new Error("no search field");
    return input;
}

/** Type into the search the way React hears it. */
function type(value: string) {
    const input = search();
    act(() => {
        Object.getOwnPropertyDescriptor(
            HTMLInputElement.prototype,
            "value",
        )?.set?.call(input, value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
    });
}

function press(key: string) {
    act(() => {
        search().dispatchEvent(
            new KeyboardEvent("keydown", { key, bubbles: true }),
        );
    });
}

describe("FontPicker", () => {
    it("puts the pairs' families on top, then the most used", async () => {
        await draw();
        const list = families();
        expect(list.slice(0, 2)).toEqual(["Fraunces", "Newsreader"]);
        expect(list).toContain("Roboto");
        expect(list.length).toBeLessThanOrEqual(62);
    });

    it('finds Playfair Display for "play"', async () => {
        await draw();
        type("play");
        expect(families()).toContain("Playfair Display");
        expect(families().every((f) => f?.toLowerCase().includes("play"))).toBe(
            true,
        );
    });

    it("lists serif families only under Serif", async () => {
        await draw();
        const serif = Array.from(host.querySelectorAll("button")).find(
            (b) => b.textContent === "Serif",
        );
        if (!serif) throw new Error("no Serif filter");
        act(() => serif.click());
        expect(serif.getAttribute("aria-pressed")).toBe("true");
        expect(families()).toContain("Playfair Display");
        expect(families()).not.toContain("Roboto");
    });

    it("moves with the arrow keys and chooses with Enter", async () => {
        await draw();
        type("playfair display");
        press("ArrowDown");
        press("Enter");
        expect(chosen[0]).toMatch(/^Playfair Display/);
    });

    it('says "Font is being prepared" while its files are fetched', async () => {
        await draw("Lora");
        await vi.waitFor(() => {
            expect(prepare).toHaveBeenCalledWith("Lora");
        });
        await vi.waitFor(() => {
            expect(host.textContent).toContain("Font is being prepared");
        });
    });

    it("asks again while a font is being prepared, and stops once it is ready", async () => {
        let calls = 0;
        prepare.mockImplementation((family: string) =>
            Promise.resolve({
                ready: family !== "Lora" || ++calls > 1,
                files: null,
            }),
        );
        await draw("Lora");
        await vi.waitFor(
            () => {
                expect(
                    prepare.mock.calls.filter(([f]) => f === "Lora"),
                ).toHaveLength(2);
                expect(host.textContent).not.toContain(
                    "Font is being prepared",
                );
            },
            { timeout: 4000 },
        );
        await new Promise((r) => setTimeout(r, 2200));
        expect(prepare.mock.calls.filter(([f]) => f === "Lora")).toHaveLength(
            2,
        );
        prepare.mockImplementation((family: string) =>
            Promise.resolve({ ready: family !== "Lora", files: null }),
        );
    });

    it("stops saying it is being prepared after the last try", async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        try {
            await draw("Lora");
            for (let i = 0; i < 12; i++) {
                await act(() => vi.advanceTimersByTimeAsync(2_000));
            }
            expect(
                prepare.mock.calls.filter(([f]) => f === "Lora"),
            ).toHaveLength(10);
            expect(host.textContent).toContain(FONT_NOT_READY);
            expect(host.textContent).not.toContain("Font is being prepared");
        } finally {
            vi.useRealTimers();
        }
    });
});
