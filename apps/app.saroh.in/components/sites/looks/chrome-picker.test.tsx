// @vitest-environment jsdom
import type { ReactNode } from "react";
import { act, useEffect } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SiteStyle, SiteStyleOptions } from "@/lib/sites/style";
import { withChrome } from "@/lib/sites/style";

import { StylePanel } from "./style-panel";
import { useEditorStyle } from "./use-editor-style";

/**
 * Brand › Header and footer (layout-library plan U9, KTD-6): a pick is a
 * draft change the style autosave sends; opening the row and leaving it
 * sends nothing, and going back to the look's own leaves `chrome` out.
 */

const updateSiteStyle = vi.fn<(...args: unknown[]) => Promise<unknown>>();
vi.mock("@/lib/sites/actions", () => ({
    updateSiteStyle: (...args: unknown[]) => updateSiteStyle(...args),
}));
vi.mock("@saroh/ui/toast", () => ({
    showError: vi.fn(),
    showSuccess: vi.fn(),
}));
vi.mock("@/components/billing/plan-refusal", () => ({
    showPlanRefusal: vi.fn(),
}));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
    usePathname: () => "/",
    useSearchParams: () => new URLSearchParams(),
}));
// The pictures, drawn in place of a frame jsdom can't lay out.
vi.mock("@/components/sites/blocks/block-thumbnail", () => ({
    BlockThumbnail: ({ children }: { children: ReactNode }) => (
        <div data-thumb="">{children}</div>
    ),
}));

const options: SiteStyleOptions = {
    rows: [
        {
            key: "pageGround",
            label: "Page ground",
            swatches: [{ key: "paper", label: "Paper", hsl: "0 0% 100%" }],
        },
    ],
    scalars: [],
};
const classic: SiteStyle = { colours: { pageGround: "paper" }, scalars: {} };

let host: HTMLDivElement;
let root: Root;
const seen: { current: ReturnType<typeof useEditorStyle> | null } = {
    current: null,
};

function Harness({ initialStyle }: { initialStyle: SiteStyle }) {
    const style = useEditorStyle({
        siteId: "site-1",
        initialStyle,
        styleOptions: options,
        onSaved: noop,
    });
    useEffect(() => {
        seen.current = style;
    });
    return (
        <StylePanel
            style={style.style}
            options={options}
            onChange={style.setStyle}
            onReset={style.resetStyle}
            saving={style.styleSaving}
            changes={style.lookChanges}
            phoneTabs
        />
    );
}
const noop = () => undefined;

beforeEach(() => {
    vi.useFakeTimers();
    updateSiteStyle.mockReset();
    updateSiteStyle.mockResolvedValue({ ok: true, data: { id: "site-1" } });
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
});

afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.useRealTimers();
    seen.current = null;
});

function render(initialStyle: SiteStyle = classic) {
    act(() => root.render(<Harness initialStyle={initialStyle} />));
    // The phone sheet's "Header and footer" tab: the picker in place.
    const tab = Array.from(
        host.querySelectorAll<HTMLElement>('[role="tab"]'),
    ).find((t) => t.textContent === "Header and footer");
    if (!tab) throw new Error("No Header and footer tab");
    act(() => {
        tab.dispatchEvent(
            new MouseEvent("mousedown", { bubbles: true, button: 0 }),
        );
        tab.click();
    });
}

function choose(group: string, id: string) {
    const el = host.querySelector<HTMLElement>(
        `[data-brand-choices="${group}"] [data-brand-choice="${id}"]`,
    );
    if (!el) throw new Error(`No ${group} choice "${id}"`);
    act(() => el.click());
}

function type(word: string, value: string) {
    const input = host.querySelector<HTMLInputElement>(
        `[data-chrome-word="${word}"]`,
    );
    if (!input) throw new Error(`No box for ${word}`);
    act(() => {
        Object.getOwnPropertyDescriptor(
            HTMLInputElement.prototype,
            "value",
        )?.set?.call(input, value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
    });
}

async function settle() {
    await act(() => vi.advanceTimersByTimeAsync(800));
    await act(async () => {
        await Promise.resolve();
    });
}

describe("Header and footer", () => {
    it("opening it and choosing nothing writes nothing", async () => {
        render();
        expect(
            host.querySelector('[data-brand-choices="header"]'),
        ).not.toBeNull();
        // The look's own is the one in force.
        expect(
            host
                .querySelector(
                    '[data-brand-choices="header"] [data-brand-choice="own"]',
                )
                ?.getAttribute("aria-pressed"),
        ).toBe("true");
        await settle();
        expect(updateSiteStyle).not.toHaveBeenCalled();
        expect(seen.current?.styleDirty).toBe(false);
        expect(seen.current?.style).not.toHaveProperty("chrome");
    });

    it("a header layout saves to the draft, and the look's own takes it away again", async () => {
        render();
        choose("header", "centred");
        await settle();
        expect(updateSiteStyle).toHaveBeenLastCalledWith(
            "site-1",
            expect.objectContaining({ chrome: { header: "centred" } }),
        );
        choose("header", "own");
        await settle();
        const sent = updateSiteStyle.mock.lastCall?.[1] as SiteStyle;
        expect(sent).not.toHaveProperty("chrome");
        expect(sent).toEqual(classic);
    });

    it("a footer layout and the main button's words save; an empty box is today's word", async () => {
        render();
        choose("footer", "band");
        const action = host.querySelector<HTMLInputElement>(
            '[data-chrome-word="action"]',
        );
        // Empty, with the words the page shows as its placeholder.
        expect(action?.value).toBe("");
        expect(action?.placeholder).toBe("Book, Order or Contact us");
        expect(
            host.querySelector<HTMLInputElement>('[data-chrome-word="hours"]')
                ?.placeholder,
        ).toBe("Today");
        type("action", "Reserve");
        await settle();
        expect(updateSiteStyle).toHaveBeenLastCalledWith(
            "site-1",
            expect.objectContaining({
                chrome: { footer: "band", words: { action: "Reserve" } },
            }),
        );
        type("action", "");
        await settle();
        expect(
            (updateSiteStyle.mock.lastCall?.[1] as SiteStyle).chrome,
        ).toEqual({ footer: "band" });
    });

    it("the main button's choice saves; Automatic takes the key away (KTD-12)", async () => {
        render();
        const pick = (id: string) => {
            const el = host.querySelector<HTMLElement>(
                `[data-chrome-action-choice="${id}"]`,
            );
            if (!el) throw new Error(`No main button choice "${id}"`);
            act(() => el.click());
        };
        expect(
            host
                .querySelector('[data-chrome-action-choice="auto"]')
                ?.getAttribute("data-state"),
        ).toBe("on");
        pick("shop");
        await settle();
        expect(updateSiteStyle).toHaveBeenLastCalledWith(
            "site-1",
            expect.objectContaining({ chrome: { action: "shop" } }),
        );
        pick("auto");
        await settle();
        expect(updateSiteStyle.mock.lastCall?.[1]).toEqual(classic);
    });

    it("the footer's main button switch saves off, and on again takes the key away", async () => {
        render();
        const toggle = () => {
            const el = Array.from(
                host.querySelectorAll<HTMLElement>('[role="switch"]'),
            ).find((s) =>
                s
                    .closest("label")
                    ?.textContent.includes(
                        "Show the main button in the footer",
                    ),
            );
            if (!el) throw new Error("No footer button switch");
            act(() => el.click());
            return el;
        };
        expect(toggle().getAttribute("aria-checked")).toBe("false");
        await settle();
        expect(updateSiteStyle).toHaveBeenLastCalledWith(
            "site-1",
            expect.objectContaining({ chrome: { footerAction: false } }),
        );
        toggle();
        await settle();
        expect(updateSiteStyle.mock.lastCall?.[1]).toEqual(classic);
        // A footer with no place for the button offers no switch.
        choose("footer", "band");
        expect(host.textContent).not.toContain(
            "Show the main button in the footer",
        );
    });

    it("the notice box shows only with the notice header", () => {
        render();
        expect(host.querySelector("[data-chrome-notice]")).toBeNull();
        choose("header", "announcement");
        expect(host.querySelector("[data-chrome-notice]")).not.toBeNull();
    });

    it("Reset to the look keeps the header and footer", () => {
        render({ ...classic, chrome: { header: "minimal" } });
        act(() => seen.current?.resetStyle());
        expect(seen.current?.style.chrome).toEqual({ header: "minimal" });
    });
});

describe("withChrome", () => {
    it("leaves out blank words, a wordless notice and an empty chrome", () => {
        expect(
            withChrome(classic, {
                words: { action: "", call: "Ring us" },
                announcement: { text: "" },
            }),
        ).toEqual({ ...classic, chrome: { words: { call: "Ring us" } } });
        expect(
            withChrome(
                { ...classic, chrome: { header: "split" } },
                { header: undefined, words: { action: "" } },
            ),
        ).toEqual(classic);
    });
});
