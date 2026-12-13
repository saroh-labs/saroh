// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { OrganizationSettings } from "@/lib/organizations/settings-service";
import { renderWithQuery } from "@/lib/query/test-utils";
import type { SiteDetail } from "@/lib/sites/service";
import type { SiteStyle, SiteStyleOptions } from "@/lib/sites/style";

import { SiteLook } from "./site-look";

/**
 * Website › Look and colours (owner, 9 Dec 2026): a palette is kept here,
 * saved to the draft with the tab's business and nothing published; the
 * logo's Change is offered only to whoever may change the business.
 */

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
// Server reads the screen's parts import: never called here.
vi.mock("@/lib/api/http", () => ({}));
const actions = vi.hoisted(() => ({ updateSiteStyle: vi.fn() }));
vi.mock("@/lib/sites/actions", () => actions);
vi.mock("@/lib/organizations/settings-actions", () => ({
    saveBusinessLogo: vi.fn(),
    saveBusinessLogoInPlace: vi.fn(),
}));
const toasts = vi.hoisted(() => ({ showSuccess: vi.fn(), showError: vi.fn() }));
vi.mock("@saroh/ui/toast", () => toasts);

const options: SiteStyleOptions = {
    rows: [],
    scalars: [],
    colourways: [
        {
            id: "kesar",
            name: "Kesar",
            style: { colours: { accent: "clay" }, scalars: {} },
            chips: ["0 0% 100%", "24 10% 10%"],
        },
        {
            id: "mauve",
            name: "Mauve",
            style: { colours: { accent: "teal" }, scalars: {} },
            chips: ["300 20% 96%", "24 10% 10%"],
        },
    ],
    startColourway: "kesar",
};
const style: SiteStyle = { colours: { accent: "clay" }, scalars: {} };
const site = {
    id: "site_1",
    name: "Rye",
    can: { edit: true },
    style,
    styleOptions: options,
    icon: { own: null, businessLogoUrl: "https://img.example.com/logo.png" },
} as unknown as SiteDetail;
const business = { name: "Rye", logo: null } as OrganizationSettings;

const saved = vi.fn(() => Promise.resolve());
const draw = (b: OrganizationSettings | null, s = site) =>
    renderWithQuery(
        <SiteLook site={s} business={b} save={{ orgId: "org_1", saved }} />,
    );
const button = (host: HTMLElement, name: string) =>
    Array.from(host.querySelectorAll("button")).find(
        (b) => b.textContent.trim() === name,
    );

afterEach(() => vi.clearAllMocks());

describe("Look and colours, in place", () => {
    it("keeps a palette to the draft, for the tab's business", async () => {
        actions.updateSiteStyle.mockResolvedValue({
            ok: true,
            data: { id: "site_1" },
        });
        const view = draw(business);
        act(() => button(view.host, "Change")?.click());
        act(() =>
            view.host
                .querySelector<HTMLButtonElement>('[data-palette="mauve"]')
                ?.click(),
        );
        // No page to try it on here, so nothing says it is being tried.
        expect(view.host.textContent).not.toContain("Trying");
        expect(actions.updateSiteStyle).not.toHaveBeenCalled();
        await act(async () => {
            button(view.host, "Keep")?.click();
            await Promise.resolve();
        });
        expect(actions.updateSiteStyle).toHaveBeenCalledWith(
            "site_1",
            expect.objectContaining({ colours: { accent: "teal" } }),
            "org_1",
        );
        expect(saved).toHaveBeenCalledTimes(1);
        expect(toasts.showSuccess).toHaveBeenCalledWith(
            "Colours saved. Publish to make them public.",
        );
        view.unmount();
    });

    it("says a refusal and reads nothing again", async () => {
        actions.updateSiteStyle.mockResolvedValue({
            ok: false,
            error: "Couldn't save the style.",
        });
        const view = draw(business);
        act(() => button(view.host, "Change")?.click());
        act(() =>
            view.host
                .querySelector<HTMLButtonElement>('[data-palette="mauve"]')
                ?.click(),
        );
        await act(async () => {
            button(view.host, "Keep")?.click();
            await Promise.resolve();
        });
        expect(toasts.showError).toHaveBeenCalledWith(
            "Couldn't save the style.",
        );
        expect(saved).not.toHaveBeenCalled();
        view.unmount();
    });

    it("keeps the way to the editor, and the logo's Change for whoever may change the business", () => {
        const can = draw(business);
        expect(
            can.host.querySelector('a[href="/sites/site_1"]')?.textContent,
        ).toBe("Open editor");
        expect(can.host.querySelector("#logo")).not.toBeNull();
        expect(button(can.host, "Add logo")).toBeDefined();
        can.unmount();

        // Someone who may not: the logo is read, with nothing to press.
        const cannot = draw(null);
        expect(
            cannot.host.querySelector('img[alt="Business logo"]'),
        ).not.toBeNull();
        expect(button(cannot.host, "Add logo")).toBeUndefined();
        expect(cannot.host.querySelector("#site-look-change-logo")).toBeNull();
        cannot.unmount();
    });

    it("offers no palette change to someone who can't edit the site", () => {
        const view = draw(null, {
            ...site,
            can: { edit: false },
        } as unknown as SiteDetail);
        expect(button(view.host, "Change")).toBeUndefined();
        view.unmount();
    });
});
