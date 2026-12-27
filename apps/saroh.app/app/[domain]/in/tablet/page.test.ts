import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import TabletPage from "./page";

const h = vi.hoisted(() => ({ state: "off" }));
vi.mock("@/lib/account-site", () => ({
    getAccountSite: () => Promise.resolve(null),
}));
vi.mock("@/lib/check-in", () => ({
    CHECK_IN_METADATA: {},
    readTablet: () =>
        Promise.resolve({
            state: h.state,
            code: null,
            changesInMs: 0,
            business: "Iron Yard",
        }),
}));
vi.mock("@/components/check-in-tablet", () => ({
    TabletRefresh: ({ inMs }: { inMs: number }) => `again in ${inMs}`,
}));

it.each(["off", "old"])(
    "a tablet told %s looks again, so turning it back on needs no touch",
    async (state) => {
        h.state = state;
        const page = await TabletPage({
            params: Promise.resolve({ domain: "iron.example.com" }),
            searchParams: Promise.resolve({ key: "k" }),
        });
        expect(renderToStaticMarkup(page)).toContain("again in 30000");
    },
);
