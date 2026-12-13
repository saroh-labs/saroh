// @vitest-environment jsdom
import type { ReactNode } from "react";
import { act, useState } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SiteStyle, SiteStyleOptions } from "@/lib/sites/style";
import { withAccount } from "@/lib/sites/style";

import { StylePanel } from "./style-panel";

/**
 * Brand › Customer account (layout-library plan U9, KTD-8): only while the
 * account area is on; a pick changes the style, choosing nothing changes
 * nothing, and "As it is now" leaves `account` out.
 */

vi.mock("next/image", () => ({ default: () => null }));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
    usePathname: () => "/account",
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/sites/blocks/block-thumbnail", () => ({
    BlockThumbnail: ({ children }: { children: ReactNode }) => (
        <div data-thumb="">{children}</div>
    ),
}));

const base: SiteStyleOptions = {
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
const changes: SiteStyle[] = [];

function Harness({
    options,
    phone,
}: {
    options: SiteStyleOptions;
    phone: boolean;
}) {
    const [style, setStyle] = useState(classic);
    return (
        <StylePanel
            style={style}
            options={options}
            onChange={(next) => {
                changes.push(next);
                setStyle(next);
            }}
            onReset={() => undefined}
            saving={false}
            phoneTabs={phone}
        />
    );
}

beforeEach(() => {
    changes.length = 0;
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
});

afterEach(() => {
    act(() => root.unmount());
    host.remove();
});

function render(accountArea: boolean | undefined, phone = false) {
    act(() =>
        root.render(
            <Harness options={{ ...base, accountArea }} phone={phone} />,
        ),
    );
}

const tabs = () =>
    Array.from(host.querySelectorAll<HTMLElement>('[role="tab"]')).map(
        (t) => t.textContent,
    );

function openTab(name: string) {
    const tab = Array.from(
        host.querySelectorAll<HTMLElement>('[role="tab"]'),
    ).find((t) => t.textContent === name);
    if (!tab) throw new Error(`No ${name} tab`);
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

describe("Customer account", () => {
    it("is absent while the account area is off, on a desk and a phone", () => {
        render(false);
        expect(host.querySelector('[data-brand-row="account"]')).toBeNull();
        expect(host.querySelector('[data-brand-row="chrome"]')).not.toBeNull();
        act(() => root.unmount());
        root = createRoot(host);
        render(undefined, true);
        expect(tabs()).not.toContain("Customer account");
        expect(tabs()).toContain("Header and footer");
    });

    it("is a row while the account area is on", () => {
        render(true);
        expect(
            host.querySelector('[data-brand-row="account"]')?.textContent,
        ).toContain("As it is now");
    });

    it("opening it and choosing nothing changes nothing", () => {
        render(true, true);
        openTab("Customer account");
        // Each layout pictured with the sample customer.
        expect(host.textContent).toContain("Asha");
        expect(
            host
                .querySelector(
                    '[data-brand-choices="account"] [data-brand-choice="own"]',
                )
                ?.getAttribute("aria-pressed"),
        ).toBe("true");
        expect(changes).toEqual([]);
    });

    it("a layout and a sign-in page change the style; As it is now takes the layout away", () => {
        render(true, true);
        openTab("Customer account");
        choose("account", "overview");
        expect(changes.at(-1)?.account).toEqual({ layout: "overview" });
        choose("sign-in", "beside");
        expect(changes.at(-1)?.account).toEqual({
            layout: "overview",
            signIn: "beside",
        });
        choose("account", "own");
        choose("sign-in", "own");
        expect(changes.at(-1)).toEqual(classic);
    });
});

describe("withAccount", () => {
    it("leaves an empty account out", () => {
        expect(
            withAccount({ ...classic, account: { layout: "tabs" } }, {}),
        ).toEqual(classic);
    });
});
