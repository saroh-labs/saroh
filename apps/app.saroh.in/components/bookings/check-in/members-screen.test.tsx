import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { CheckInSettingsRead } from "@/lib/check-in/types";
import { RECOMMENDED_LOOK, RECOMMENDED_RULES } from "@/lib/check-in/words";

import { CheckInMembersScreen } from "./members-screen";

let data: CheckInSettingsRead;

vi.mock("@/lib/check-in/use-check-in", () => ({
    useCheckInSettings: () => ({ data, isError: false }),
    useSaveCheckIn: () => vi.fn(),
    useNewPoster: () => vi.fn(),
}));
vi.mock("@tanstack/react-query", async (actual) => ({
    ...(await actual<typeof import("@tanstack/react-query")>()),
    useQuery: () => ({ data: { firstName: "Vikram" } }),
}));
vi.mock("@/lib/query/org", () => ({ useOrgId: () => "org-1" }));
vi.mock("next/navigation", () => ({
    usePathname: () => "/bookings/check-in/members",
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
}));

function make(over: Partial<CheckInSettingsRead> = {}): CheckInSettingsRead {
    return {
        settings: {
            ...RECOMMENDED_RULES,
            look: RECOMMENDED_LOOK,
            posterKey: "key",
            tabletKey: "tablet",
            canEdit: true,
        },
        origin: "https://iron.example.com",
        business: "Iron Yard",
        brand: null,
        siteLive: true,
        ...over,
    };
}

const draw = () => renderToStaticMarkup(<CheckInMembersScreen />);

describe("What members see", () => {
    it("says once that the site must be published, with the way to publish", () => {
        data = make({ siteLive: false });
        const html = draw();
        expect(html).toContain("data-site-unpublished");
        expect(html).toContain("Publish it for the poster to work.");
        expect(html).toContain('href="/sites"');
    });

    it("says nothing about the site while it is live", () => {
        data = make();
        expect(draw()).not.toContain("data-site-unpublished");
    });

    it("shows Staff one message: the site's when it isn't live, else the read-only line", () => {
        const staff = (siteLive: boolean) =>
            make({
                siteLive,
                settings: { ...make().settings, canEdit: false },
            });
        data = staff(false);
        let html = draw();
        expect(html).toContain("data-site-unpublished");
        expect(html).not.toContain("data-read-only");
        data = staff(true);
        html = draw();
        expect(html).toContain("Ask Vikram if something should change.");
    });

    it("goes back to Check-in on a phone, where the desk has the strips", () => {
        data = make();
        const html = draw();
        expect(html).toContain('min-[760px]:hidden" href="/bookings/check-in"');
        expect(html).toContain(
            '<div class="max-[759px]:hidden"><div data-tab-strip',
        );
    });
});
