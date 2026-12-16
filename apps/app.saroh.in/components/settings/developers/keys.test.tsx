// @vitest-environment jsdom
/**
 * New key: a server key may let the business's own website take bookings
 * and orders (`storefront:mint`); a website key never offers it.
 */
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
const createApiKey = vi.fn<(...a: unknown[]) => Promise<unknown>>();
vi.mock("@/lib/api-keys/actions", () => ({
    createApiKey: (...a: unknown[]) => createApiKey(...a),
    revokeApiKey: vi.fn(),
    rollApiKey: vi.fn(),
    updateApiKey: vi.fn(),
}));

import { Keys } from "./keys";

const WEBSITE = "Your own website takes bookings and orders";
let root: Root;
let host: HTMLDivElement;

function draw(actions: string[]) {
    act(() =>
        root.render(
            <Keys
                keys={[]}
                selfId="me"
                business="Northwind Supply"
                actions={actions}
                open={["PUBLISHABLE", "SECRET"]}
                count={0}
                cap={null}
                docs="https://docs.example.in"
                zone="Asia/Kolkata"
            />,
        ),
    );
}

beforeEach(() => {
    (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    createApiKey.mockReset().mockResolvedValue({
        ok: true,
        data: { key: { name: "Site server" }, token: "sk_test" },
    });
});

afterEach(() => {
    act(() => root.unmount());
    document.body.innerHTML = "";
});

const press = (el: HTMLElement) =>
    act(async () => {
        el.click();
        await new Promise((r) => setTimeout(r, 0));
    });
const button = (name: string) => {
    const hit = Array.from(document.body.querySelectorAll("button")).find(
        (b) => b.textContent.trim() === name,
    );
    if (!hit) throw new Error(`No ${name} button`);
    return hit;
};
const tickOrNull = (words: string) => {
    const label = Array.from(document.body.querySelectorAll("label")).find(
        (l) => l.textContent.includes(words),
    );
    return label
        ? document.getElementById(label.getAttribute("for") ?? "")
        : null;
};
const tick = (words: string) => {
    const hit = tickOrNull(words);
    if (!hit) throw new Error(`No ${words} tick`);
    return hit;
};
function typeName(value: string) {
    const input = document.body.querySelector<HTMLInputElement>(
        'input[maxlength="80"]',
    );
    if (!input) throw new Error("No name field");
    act(() => {
        Object.getOwnPropertyDescriptor(
            HTMLInputElement.prototype,
            "value",
        )?.set?.call(input, value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
    });
}

describe("a key for the business's own website", () => {
    it("asks for storefront:mint on a server key when ticked", async () => {
        draw(["store:read", "storefront:mint"]);
        await press(button("New key"));
        typeName("Site server");
        await press(tick(WEBSITE));
        await press(button("Create key"));
        expect(createApiKey).toHaveBeenCalledTimes(1);
        const body = createApiKey.mock.calls[0][0] as { scope: string[] };
        expect(body.scope).toContain("storefront:mint");
        expect(body.scope).toContain("store:read");
    });

    it("leaves it out unticked", async () => {
        draw(["store:read", "storefront:mint"]);
        await press(button("New key"));
        typeName("Site server");
        await press(button("Create key"));
        const body = createApiKey.mock.calls[0][0] as { scope: string[] };
        expect(body.scope).not.toContain("storefront:mint");
    });

    it("never offers it on a website key, nor to someone who can't", async () => {
        draw(["store:read", "storefront:mint"]);
        await press(button("New key"));
        expect(tickOrNull(WEBSITE)).not.toBeNull();
        const website = Array.from(
            document.body.querySelectorAll<HTMLElement>("[role=radio]"),
        ).find((r) => r.textContent.includes("Website"));
        await press(website ?? tick("Website"));
        expect(document.body.textContent).not.toContain(WEBSITE);

        act(() => root.unmount());
        document.body.innerHTML = "";
        host = document.createElement("div");
        document.body.appendChild(host);
        root = createRoot(host);
        draw(["store:read"]);
        await press(button("New key"));
        expect(document.body.textContent).not.toContain(WEBSITE);
    });
});
