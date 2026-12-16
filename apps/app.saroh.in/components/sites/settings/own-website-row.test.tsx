// @vitest-environment jsdom
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    OWN_WEBSITE_OFF,
    OWN_WEBSITE_ON,
    OwnWebsiteRow,
    showsOwnWebsiteRow,
} from "./own-website-row";

const reread = vi.fn();
vi.mock("@/components/sites/settings/settings-saved", () => ({
    useSettingsSaved: () => ({
        orgId: "org_1",
        saved: () => {
            reread();
            return Promise.resolve();
        },
    }),
}));
const save = vi.fn();
vi.mock("@/lib/sites/actions", () => ({
    setUsesOwnWebsite: (...args: unknown[]) => save(...args) as unknown,
}));
const showError = vi.fn();
const showSuccess = vi.fn();
vi.mock("@saroh/ui/toast", () => ({
    showError: (...args: unknown[]) => showError(...args) as unknown,
    showSuccess: (...args: unknown[]) => showSuccess(...args) as unknown,
}));

/**
 * "Use my own website" (DEC-296 B): the row says whether it is on; an owner
 * or admin changes it in a sheet that says what turning it on does.
 */
describe("OwnWebsiteRow, read", () => {
    it("says on or off, and offers nothing to press without org:update", () => {
        const off = renderToStaticMarkup(
            <OwnWebsiteRow on={false} canChange={false} />,
        );
        expect(off).toContain(OWN_WEBSITE_OFF);
        expect(off).toContain("Only an owner or admin can change it.");
        expect(off).not.toContain("<button");
        const on = renderToStaticMarkup(<OwnWebsiteRow on canChange={false} />);
        expect(on).toContain(OWN_WEBSITE_ON.replaceAll("'", "&#x27;"));
    });

    it("gives an owner or admin Change", () => {
        const html = renderToStaticMarkup(
            <OwnWebsiteRow on={false} canChange />,
        );
        expect(html).toContain(">Change</button>");
        expect(html).not.toContain("Only an owner or admin");
    });
});

describe("the Use my own website sheet", () => {
    let root: Root;
    let host: HTMLDivElement;

    beforeEach(() => {
        (
            globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
        ).IS_REACT_ACT_ENVIRONMENT = true;
        vi.stubGlobal(
            "ResizeObserver",
            class {
                observe = vi.fn();
                unobserve = vi.fn();
                disconnect = vi.fn();
            },
        );
        host = document.createElement("div");
        document.body.appendChild(host);
        root = createRoot(host);
        save.mockReset();
        showError.mockReset();
        showSuccess.mockReset();
        reread.mockReset();
        save.mockResolvedValue({ ok: true, data: { usesOwnWebsite: true } });
    });

    afterEach(() => {
        act(() => root.unmount());
        host.remove();
    });

    const draw = (on: boolean) =>
        act(() => root.render(<OwnWebsiteRow on={on} canChange />));
    const button = (name: string) =>
        Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find(
            (b) => b.textContent === name,
        );
    const sheet = () => document.querySelector<HTMLElement>('[role="dialog"]');
    const toggle = () =>
        sheet()?.querySelector<HTMLButtonElement>('[role="switch"]');
    const says = () =>
        host.querySelector('[data-testid="own-website-summary"]')?.textContent;

    async function press(el: HTMLElement | null | undefined) {
        if (!el) throw new Error("Nothing to press");
        await act(async () => {
            el.click();
            await Promise.resolve();
        });
        for (let i = 0; i < 2; i++) {
            await act(async () => {
                await new Promise((r) => setTimeout(r, 0));
            });
        }
    }

    it("turning it on says what happens first, then saves and the row says on", async () => {
        draw(false);
        await press(button("Change"));
        expect(sheet()?.textContent).not.toContain("stops showing");
        await press(toggle());
        expect(sheet()?.textContent).toContain(
            "This Saroh site stops showing at your web address and at your own domain.",
        );
        expect(save).not.toHaveBeenCalled();
        await press(button("Turn on"));
        expect(save).toHaveBeenCalledWith(true, "org_1");
        expect(reread).toHaveBeenCalled();
        expect(showSuccess).toHaveBeenCalled();
        expect(sheet()).toBeNull();
        expect(says()).toBe(OWN_WEBSITE_ON);
    });

    it("turning it off saves off", async () => {
        save.mockResolvedValue({ ok: true, data: { usesOwnWebsite: false } });
        draw(true);
        await press(button("Change"));
        await press(toggle());
        await press(button("Save"));
        expect(save).toHaveBeenCalledWith(false, "org_1");
        expect(says()).toBe(OWN_WEBSITE_OFF);
    });

    it("a failed save says why and keeps the row as it was", async () => {
        save.mockResolvedValue({
            ok: false,
            error: "Only an owner or admin can change this.",
        });
        draw(false);
        await press(button("Change"));
        await press(toggle());
        await press(button("Turn on"));
        expect(showError).toHaveBeenCalledWith(
            "Only an owner or admin can change this.",
        );
        expect(says()).toBe(OWN_WEBSITE_OFF);
        expect(toggle()?.getAttribute("aria-checked")).toBe("true");
    });
});

describe("showsOwnWebsiteRow", () => {
    it("hides the row without the storefront API, unless it is already on", () => {
        expect(showsOwnWebsiteRow({})).toBe(false);
        expect(showsOwnWebsiteRow({ ownWebsiteOffered: false })).toBe(false);
        expect(showsOwnWebsiteRow({ ownWebsiteOffered: true })).toBe(true);
        expect(
            showsOwnWebsiteRow({
                usesOwnWebsite: true,
                ownWebsiteOffered: false,
            }),
        ).toBe(true);
    });
});
