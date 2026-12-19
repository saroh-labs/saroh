import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { HomeHeader } from "./home-header";

vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
    usePathname: () => "/",
}));

describe("Home's header line (DEC-306)", () => {
    it("says the summary under the date when there is one", () => {
        const html = renderToStaticMarkup(
            <HomeHeader
                lastDay={null}
                name="Riya"
                businessName="Glow Studio"
                summary="You're ₹6,100 ahead of last week. 10 things need you, 3 of them today."
            />,
        );
        expect(html).toContain("data-home-summary");
        expect(html).toContain("10 things need you, 3 of them today.");
    });

    it("draws no line without one, nor while reading", () => {
        const base = {
            lastDay: null,
            name: "Riya",
            businessName: "Glow Studio",
        };
        expect(renderToStaticMarkup(<HomeHeader {...base} />)).not.toContain(
            "data-home-summary",
        );
        expect(
            renderToStaticMarkup(<HomeHeader {...base} reading summary="x" />),
        ).not.toContain("data-home-summary");
    });
});
