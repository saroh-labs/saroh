// @vitest-environment jsdom
/**
 * One email's "Stopped" (DEC-305): who stopped it, newest first as the API
 * gives them, a contact by name (to their page) and anyone else by address,
 * the rest counted, and why there's no switch back. Without customers'
 * details (stops null) only the count shows; nothing here undoes a stop.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import type { EmailStops } from "@/lib/emails/queries";
import { renderWithQuery } from "@/lib/query/test-utils";

import { ONLY_THEY_UNDO, StopsList } from "./stopped-by";

vi.mock("@/lib/emails/actions", () => ({
    sendEmailTest: vi.fn(),
    resetEmail: vi.fn(),
}));

let unmount: (() => void) | null = null;
afterEach(() => {
    unmount?.();
    unmount = null;
});

function draw(stops: EmailStops) {
    const r = renderWithQuery(<StopsList stops={stops} />);
    unmount = r.unmount;
    return r.host;
}

describe("StopsList", () => {
    it("lists who stopped, a contact by name, then the rest counted", () => {
        const host = draw({
            stops: [
                {
                    address: "asha@example.com",
                    name: "Asha Rao",
                    contactId: "c_1",
                    at: "2026-12-18T10:00:00Z",
                },
                {
                    address: "ben@example.com",
                    name: null,
                    contactId: null,
                    at: "2026-12-17T10:00:00Z",
                },
            ],
            more: 4,
        });
        const items = Array.from(host.querySelectorAll("li"));
        expect(
            items.map((li) => li.querySelector("span")?.textContent),
        ).toEqual(["Asha Rao", "ben@example.com"]);
        expect(host.querySelector("a")?.getAttribute("href")).toBe(
            "/contacts/c_1",
        );
        expect(host.textContent).not.toContain("asha@example.com");
        expect(host.textContent).toContain("and 4 more");
        expect(host.textContent).toContain(ONLY_THEY_UNDO);
        expect(host.querySelector("button")).toBeNull();
    });

    it("without customers' details, lists no one", () => {
        const host = draw({ stops: null, more: 0 });
        expect(host.textContent).toBe("");
    });
});
