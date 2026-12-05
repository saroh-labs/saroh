import type {
    LookId,
    RenderedPlans,
    RenderedProductGrid,
    RenderedServicesList,
} from "@saroh/block-contract";
import { BLOCK_META } from "@saroh/block-contract";
import { act, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
    SAMPLE_PLANS,
    SAMPLE_PRODUCTS,
    SAMPLE_SERVICES,
} from "../block-fixture-preview";
import { PageSections } from "../section-renderer";
import type { Slot } from "./booking";
import PlansSection from "./plans";
import { featuredPlan } from "./plans-club";
import ProductGridSection from "./product-grid";
import ServicesListSection from "./services-list";
import { NOTHING_OPEN } from "./services-next-open";

/**
 * The 5 Dec shop and services layouts (plan U5): Product grid `list`,
 * Services `nextOpen` and Plans `club`. A new layout never drops a
 * capability: every service row keeps Book, its duration and its price;
 * every plan keeps its button.
 */

const LOOKS: LookId[] = ["folio", "quiet", "live"];

const SLOTS: Slot[] = [
    { startAt: "2026-12-07T10:00:00.000Z", endAt: "2026-12-07T10:30:00.000Z" },
];

const servicesFixture = (variant: string) =>
    (BLOCK_META.servicesList.fixtures as Record<string, unknown>)[
        variant
    ] as RenderedServicesList;

describe("Product grid: list", () => {
    const content = BLOCK_META.productGrid.fixtures.list as RenderedProductGrid;

    it("draws a row a product: its name as the link, its price, and Choose size for one with options", () => {
        const { container } = render(
            <ProductGridSection
                content={content}
                feed={{ products: SAMPLE_PRODUCTS, basePath: "/shop" }}
            />,
        );
        const rows = container.querySelectorAll("[data-product-list] > li");
        expect(rows).toHaveLength(3);
        expect(
            screen
                .getByRole("link", { name: "Sourdough loaf" })
                .getAttribute("href"),
        ).toBe("/shop/sourdough");
        expect(screen.getByText("From ₹250")).toBeTruthy();
        expect(
            screen
                .getByRole("link", { name: "Choose size: Sourdough loaf" })
                .getAttribute("href"),
        ).toBe("/shop/sourdough");
        expect(
            within(rows[1] as HTMLElement).getByText("Sold out"),
        ).toBeTruthy();
    });

    it("with Add on the card, the row's control is the bag's Add", () => {
        const products = SAMPLE_PRODUCTS.map((p) => ({
            ...p,
            listingId: `listing-${p.slug}`,
        }));
        render(
            <ProductGridSection
                content={{ ...content, addInPlace: true }}
                feed={{ products, basePath: "/shop", bagSite: "site_1" }}
            />,
        );
        // House blend has one option: Add. Sourdough is chosen on its page.
        expect(
            screen.getByRole("button", {
                name: "Add House blend beans to your bag",
            }),
        ).toBeTruthy();
        expect(
            screen.getByRole("link", { name: "Choose size: Sourdough loaf" }),
        ).toBeTruthy();
    });

    it("ignores the old Show as: List, and the other layouts don't draw it", () => {
        const { container } = render(
            <ProductGridSection
                content={{ ...content, layout: "cards" }}
                feed={{ products: SAMPLE_PRODUCTS, basePath: "/shop" }}
            />,
        );
        expect(container.querySelector("[data-product-list]")).toBeTruthy();
        for (const variant of ["default", "lead", "plates"]) {
            const view = render(
                <ProductGridSection
                    content={{ ...content, variant }}
                    feed={{ products: SAMPLE_PRODUCTS, basePath: "/shop" }}
                />,
            );
            expect(
                view.container.querySelector("[data-product-list]"),
            ).toBeNull();
            view.unmount();
        }
    });
});

describe("Services: next open", () => {
    const content = servicesFixture("nextOpen");
    const realFetch = globalThis.fetch;
    afterEach(() => {
        globalThis.fetch = realFetch;
    });

    it("draws each service's next open time from the sample times, with Book", () => {
        render(
            <ServicesListSection
                content={content}
                services={SAMPLE_SERVICES}
                slots={SLOTS}
                bookHref="/book"
            />,
        );
        // Sample times link nowhere: they are not the business's.
        expect(document.querySelectorAll("span[data-next-open]")).toHaveLength(
            3,
        );
        for (const s of SAMPLE_SERVICES) {
            expect(
                screen.getByRole("link", { name: `Book: ${s.name}` }),
            ).toBeTruthy();
        }
    });

    it("reads each service's days and links its first open time into the booking page", async () => {
        const days = {
            timezone: "Asia/Kolkata",
            kind: "one",
            capacity: 1,
            days: [
                { date: "2026-12-07", open: false, closed: true, starts: [] },
                {
                    date: "2026-12-08",
                    open: true,
                    starts: [
                        {
                            startAt: "2026-12-08T04:30:00.000Z",
                            endAt: "2026-12-08T05:15:00.000Z",
                            staffId: null,
                            staffName: null,
                            placesLeft: null,
                        },
                    ],
                },
            ],
        };
        const fetchMock = vi.fn((_url: string) =>
            Promise.resolve(new Response(JSON.stringify(days))),
        );
        globalThis.fetch = fetchMock as unknown as typeof fetch;
        render(
            <ServicesListSection
                content={content}
                services={[SAMPLE_SERVICES[0]]}
                siteId="site_1"
                bookHref="/book"
            />,
        );
        await act(async () => {
            await Promise.resolve();
        });
        expect(fetchMock.mock.calls[0]?.[0]).toContain(
            "/public/sites/site_1/services/fixture-cut/days",
        );
        const time = await screen.findByRole("link", {
            name: /^Book Cut and finish, next open Tue 8 Dec/,
        });
        expect(time.getAttribute("href")).toBe(
            "/book?service=fixture-cut&date=2026-12-08&start=10%3A00",
        );
    });

    it("with nothing open, says so as booking does, offers Ask, and keeps Book", async () => {
        globalThis.fetch = vi.fn(() =>
            Promise.resolve(new Response("", { status: 404 })),
        );
        render(
            <ServicesListSection
                content={content}
                services={[SAMPLE_SERVICES[1]]}
                feed={{
                    services: [SAMPLE_SERVICES[1]],
                    askHref: "/contact#enquiry",
                }}
                siteId="site_1"
                bookHref="/book"
            />,
        );
        expect(await screen.findByText(new RegExp(NOTHING_OPEN))).toBeTruthy();
        expect(
            screen
                .getByRole("link", { name: "Ask about Full colour" })
                .getAttribute("href"),
        ).toBe("/contact#enquiry");
        expect(
            screen.getByRole("link", { name: "Book: Full colour" }),
        ).toBeTruthy();
    });

    it("claims no time with nowhere to read from", () => {
        globalThis.fetch = vi.fn();
        render(
            <ServicesListSection
                content={content}
                services={SAMPLE_SERVICES}
            />,
        );
        expect(document.querySelector("[data-next-open]")).toBeNull();
        expect(globalThis.fetch).not.toHaveBeenCalled();
    });
});

describe("every service row in every layout keeps Book, duration and price", () => {
    const LIST_LAYOUTS = ["default", "cards", "menu", "nextOpen"] as const;
    it.each(LIST_LAYOUTS)("%s", (variant) => {
        const { container } = render(
            <ServicesListSection
                content={{ ...servicesFixture(variant), variant }}
                services={SAMPLE_SERVICES}
                slots={SLOTS}
                bookHref="/book"
            />,
        );
        for (const s of SAMPLE_SERVICES) {
            // The plain list names it "Book Cut and finish"; the rest "Book: …".
            expect(
                screen
                    .getByRole("link", {
                        name: new RegExp(`^Book:? ${s.name}$`),
                    })
                    .getAttribute("href"),
            ).toBe(`/book?service=${s.id}`);
        }
        const text = container.textContent;
        for (const words of ["45 min", "₹600", "2 hr", "₹2,500", "15 min"]) {
            expect(text).toContain(words);
        }
    });
});

describe("Plans: club", () => {
    const content = BLOCK_META.plans.fixtures.club as RenderedPlans;

    it("features the most chosen plan beside the photo, and every plan keeps its button", () => {
        const plans = [SAMPLE_PLANS[1], SAMPLE_PLANS[0], SAMPLE_PLANS[2]];
        const { container } = render(
            <PlansSection
                content={content}
                feed={{ plans, joinHref: "/contact#enquiry" }}
            />,
        );
        expect(screen.getByRole("heading", { level: 3 }).textContent).toBe(
            "Weekly loaf",
        );
        expect(screen.getByText("Most chosen")).toBeTruthy();
        expect(container.querySelector("[data-plans-club] img")).toBeTruthy();
        for (const p of plans) {
            expect(
                screen.getByRole("link", {
                    name: `Ask about joining: ${p.name}`,
                }),
            ).toBeTruthy();
        }
    });

    it("with no highlight features the first; with no photo draws none", () => {
        expect(featuredPlan(SAMPLE_PLANS.slice(1), true)?.id).toBe(
            "sample-monthly",
        );
        expect(
            featuredPlan([SAMPLE_PLANS[1], SAMPLE_PLANS[0]], false)?.id,
        ).toBe("sample-monthly");
        const { container } = render(
            <PlansSection
                content={{ ...content, image: undefined, highlight: "none" }}
                feed={{ plans: SAMPLE_PLANS, joinHref: "/" }}
            />,
        );
        expect(container.querySelector("img")).toBeNull();
        expect(screen.queryByText("Most chosen")).toBeNull();
    });
});

describe("every plan keeps its button in every layout", () => {
    it.each(["default", "compare", "club"])("%s", (variant) => {
        render(
            <PlansSection
                content={{ title: "Plans", variant }}
                feed={{ plans: SAMPLE_PLANS, joinHref: "/contact#enquiry" }}
            />,
        );
        for (const p of SAMPLE_PLANS) {
            expect(
                screen.getByRole("link", {
                    name: `Ask about joining: ${p.name}`,
                }),
            ).toBeTruthy();
        }
    });
});

describe.each(LOOKS)("%s: the shop and services layouts", (look) => {
    it("draw under the look, with Book an outline and every plan's button", () => {
        const { container } = render(
            <PageSections
                look={look}
                sections={[
                    {
                        type: "productGrid",
                        content: BLOCK_META.productGrid.fixtures.list,
                    },
                    {
                        type: "servicesList",
                        content: servicesFixture("nextOpen"),
                    },
                    { type: "plans", content: BLOCK_META.plans.fixtures.club },
                ]}
                productGrids={[
                    { products: SAMPLE_PRODUCTS, basePath: "/shop" },
                ]}
                plans={{ plans: SAMPLE_PLANS, joinHref: "/contact#enquiry" }}
                fixtures={{ services: SAMPLE_SERVICES, slots: SLOTS }}
                bookHref="/book"
            />,
        );
        expect(container.querySelector("[data-product-list]")).toBeTruthy();
        expect(container.querySelectorAll("[data-next-open]")).toHaveLength(3);
        const book = screen.getByRole("link", { name: "Book: Cut and finish" });
        expect(book.hasAttribute("data-site-primary")).toBe(false);
        expect(container.querySelector("[data-plans-club]")).toBeTruthy();
        expect(
            screen.getAllByRole("link", { name: /^Ask about joining: / }),
        ).toHaveLength(3);
    });
});

describe("Services: next open, the merchant's choices (5 Dec)", () => {
    const content = servicesFixture("nextOpen");
    const realFetch = globalThis.fetch;
    afterEach(() => {
        globalThis.fetch = realFetch;
    });

    it("draws no Book on any row with Show a Book button off", () => {
        const { container } = render(
            <ServicesListSection
                content={{ ...content, showBook: false }}
                services={SAMPLE_SERVICES}
                slots={SLOTS}
                bookHref="/book"
            />,
        );
        expect(screen.queryByRole("link", { name: /^Book/ })).toBeNull();
        // Not even the editor's unlinked words.
        expect(
            container.querySelector("[data-services-next-open]")?.textContent,
        ).not.toMatch(/\bBook\b/);
        // Each row still says its next time.
        expect(document.querySelectorAll("[data-next-open]")).toHaveLength(
            SAMPLE_SERVICES.length,
        );
    });

    it("says the merchant's words when nothing is open, and names Ask by them", async () => {
        globalThis.fetch = vi.fn(() =>
            Promise.resolve(new Response("", { status: 404 })),
        );
        render(
            <ServicesListSection
                content={{
                    ...content,
                    nothingOpenText: "Fully booked for now.",
                    askLabel: "Message us",
                }}
                services={[SAMPLE_SERVICES[1]]}
                feed={{
                    services: [SAMPLE_SERVICES[1]],
                    askHref: "/contact#enquiry",
                }}
                siteId="site_1"
                bookHref="/book"
            />,
        );
        expect(await screen.findByText(/Fully booked for now\./)).toBeTruthy();
        expect(screen.queryByText(new RegExp(NOTHING_OPEN))).toBeNull();
        const ask = screen.getByRole("link", {
            name: "Message us: Full colour",
        });
        expect(ask).toHaveTextContent("Message us");
    });
});
