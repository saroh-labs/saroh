import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
});

it("links only website templates that have a page", async () => {
    vi.stubEnv("NEXT_PUBLIC_TEMPLATES", "on");
    vi.resetModules();
    const { Footer } = await import("./footer");
    const { PAGES } = await import("@/lib/site-map");
    const links = [
        ...renderToStaticMarkup(<Footer />).matchAll(
            /href="(\/website-templates[^"]*)"/g,
        ),
    ].map((m) => m[1]);
    expect(links).toHaveLength(5);
    const pages = PAGES.map((p) => p.path);
    expect(links.filter((l) => l && !pages.includes(l))).toEqual([]);
});
