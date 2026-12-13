// @vitest-environment jsdom
/**
 * The Big button's heading and line hints are the words the page draws
 * while they are empty, the business named as the canvas names it.
 */
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { EditorSiteName } from "@/components/sites/editor/site-name";
import type { CtaContent, Section, SitePage } from "@/lib/sites/service";

import { CtaFields } from "./cta";

vi.mock("@/lib/sites/actions", () => ({ listGridCatalogue: vi.fn() }));
vi.mock("@/components/shared/fields/media-picker", () => ({
    MediaPicker: () => null,
}));

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
    (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
});
afterEach(() => {
    act(() => root.unmount());
    host.remove();
});

const PAGES: SitePage[] = [
    {
        id: "pg_contact",
        path: "/contact",
        title: "Contact",
        isHome: false,
        hidden: false,
    },
];

function hints(content: CtaContent): (string | null)[] {
    const section: Extract<Section, { type: "cta" }> = {
        key: "sec_cta",
        type: "cta",
        contractVersion: 2,
        content,
    };
    act(() => {
        root.render(
            <EditorSiteName.Provider value="Northwind Supply">
                <CtaFields
                    section={section}
                    pages={PAGES}
                    services={{ status: "loading" }}
                    onChange={() => undefined}
                />
            </EditorSiteName.Provider>,
        );
    });
    return [
        host.querySelector("input")?.getAttribute("placeholder") ?? null,
        host.querySelector("textarea")?.getAttribute("placeholder") ?? null,
    ];
}

it("hints the words the page draws for a button to the contact page", () => {
    expect(
        hints({
            label: "Open a trade account",
            action: { kind: "page", pageId: "pg_contact" },
        }),
    ).toEqual([
        "Get in touch with Northwind Supply",
        "Ask a question, or tell us what you need.",
    ]);
});

it("follows the button: a call before its number is in", () => {
    expect(
        hints({
            label: "Call",
            action: { kind: "call", number: "" },
        }),
    ).toEqual(["Call Northwind Supply", "Talk to us on the phone."]);
});
