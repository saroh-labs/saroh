// @vitest-environment jsdom
/**
 * A customer with no name: the heading offers "Add name", which opens
 * Edit details in place, for whoever may edit them.
 */
import type { AnchorHTMLAttributes } from "react";
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Header } from "./header";

vi.mock("next/navigation", () => ({
    usePathname: () => "/contacts/c1",
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({
    default: ({
        href,
        children,
        ...props
    }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
        <a href={href} {...props}>
            {children}
        </a>
    ),
}));

let host: HTMLDivElement;
let root: Root;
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

function draw(input: { unnamed: boolean; canEdit: boolean }) {
    const onEdit = vi.fn();
    act(() =>
        root.render(
            <Header
                sells
                name={input.unnamed ? "asha@example.com" : "Asha Rao"}
                initials="A"
                tag={null}
                since="Customer since March"
                email="asha@example.com"
                phone={null}
                canEdit={input.canEdit}
                onEdit={onEdit}
                menu={[]}
                unnamed={input.unnamed}
            />,
        ),
    );
    const add = Array.from(host.querySelectorAll("button")).find(
        (b) => b.textContent === "Add name",
    );
    return { onEdit, add };
}

describe("a customer with no name", () => {
    it("offers Add name beside No name, opening Edit details in place", () => {
        const { onEdit, add } = draw({ unnamed: true, canEdit: true });
        expect(host.textContent).toContain("No name");
        act(() => add?.click());
        expect(onEdit).toHaveBeenCalledTimes(1);
    });

    it("offers nothing to someone who can't edit, or for a named customer", () => {
        expect(draw({ unnamed: true, canEdit: false }).add).toBeUndefined();
        expect(draw({ unnamed: false, canEdit: true }).add).toBeUndefined();
    });
});
