// @vitest-environment jsdom
/**
 * "I approve each booking" (DEC-307): saved as it is flipped; a service
 * with a deposit is refused, the API's sentence shown and the switch put
 * back.
 */
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const updateService = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/http", () => ({}));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("@/lib/services/actions", () => ({ updateService }));

import { ApproveSwitch } from "./approve-switch";

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
    (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    updateService.mockReset();
});
afterEach(() => {
    act(() => root.unmount());
    document.body.innerHTML = "";
});

const settle = () =>
    act(async () => {
        for (let i = 0; i < 6; i++) await Promise.resolve();
    });
const toggle = () => host.querySelector<HTMLButtonElement>('[role="switch"]');

describe("I approve each booking", () => {
    it("saves on flip", async () => {
        updateService.mockResolvedValue({ ok: true, data: {} });
        const onSaved = vi.fn();
        act(() =>
            root.render(
                <ApproveSwitch
                    serviceId="s1"
                    approves={false}
                    disabled={false}
                    onSaved={onSaved}
                />,
            ),
        );
        expect(host.textContent).toContain("I approve each booking");
        act(() => toggle()?.click());
        await settle();
        expect(updateService).toHaveBeenCalledWith(
            "s1",
            { approveEachBooking: true },
            undefined,
        );
        expect(onSaved).toHaveBeenCalled();
        expect(toggle()?.getAttribute("aria-checked")).toBe("true");
        expect(host.textContent).toContain("wait as requests");
    });

    it("shows the deposit refusal plainly and puts the switch back", async () => {
        const said =
            "A service that takes a deposit when it's booked can't also wait for you to approve each booking. Turn the deposit off first.";
        updateService.mockResolvedValue({ ok: false, error: said });
        act(() =>
            root.render(
                <ApproveSwitch
                    serviceId="s1"
                    approves={false}
                    disabled={false}
                    onSaved={vi.fn()}
                />,
            ),
        );
        act(() => toggle()?.click());
        await settle();
        expect(host.querySelector('[role="alert"]')?.textContent).toBe(said);
        expect(toggle()?.getAttribute("aria-checked")).toBe("false");
    });

    it("on a new service it is the form's, saved with the service", async () => {
        const onChange = vi.fn();
        act(() =>
            root.render(
                <ApproveSwitch
                    approves={false}
                    disabled={false}
                    onChange={onChange}
                />,
            ),
        );
        act(() => toggle()?.click());
        await settle();
        expect(onChange).toHaveBeenCalledWith(true);
        expect(updateService).not.toHaveBeenCalled();
        expect(toggle()?.getAttribute("aria-checked")).toBe("true");
    });
});
