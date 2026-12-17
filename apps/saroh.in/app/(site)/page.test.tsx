// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HOME_FAQ } from "@/content/faq";

import HomePage from "./page";

vi.mock("next/font/local", () => ({
    default: () => ({ variable: "", className: "", style: {} }),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
const noop = vi.fn();
vi.stubGlobal(
    "IntersectionObserver",
    class {
        observe = noop;
        unobserve = noop;
        disconnect = noop;
    },
);
vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: noop,
    removeEventListener: noop,
}));

afterEach(cleanup);

describe("/ (story landing)", () => {
    it("has one h1, the anchors, and every question in the markup and the FAQPage", async () => {
        const { container } = render(await HomePage());
        expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
        for (const id of ["story", "features", "pricing", "faq", "claim"])
            expect(container.querySelector(`#${id}`)).not.toBeNull();
        const asked = [...container.querySelectorAll("#faq summary")].map(
            (s) => s.textContent,
        );
        expect(asked.length).toBeGreaterThan(0);
        expect(asked.length).toBeLessThanOrEqual(HOME_FAQ.length);
        const ld = [
            ...container.querySelectorAll('script[type="application/ld+json"]'),
        ].map((s) => s.textContent);
        const faq = ld.find((t) => t.includes('"FAQPage"')) ?? "";
        for (const q of asked) expect(faq).toContain(JSON.stringify(q));
    });

    it("before launch draws no link to Pricing in the page (Gate W)", async () => {
        const { container } = render(await HomePage());
        expect(container.querySelector('a[href="/pricing"]')).toBeNull();
    });
});
