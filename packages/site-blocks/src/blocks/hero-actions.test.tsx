import type { RenderedCtaSection, RenderedHero } from "@saroh/block-contract";
import { BLOCK_META } from "@saroh/block-contract";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SAMPLE_PRODUCTS } from "../block-fixture-preview";
import { PageSections } from "../section-renderer";
import CtaSection from "./cta";
import HeroSection from "./hero";
import { heroWithLiveActions } from "./hero-actions";

/**
 * Hero and Big button links follow the modules (U4, KTD-9, audit finding
 * 2; board FTT-Hero B2): a button to the shop, the checkout or the booking
 * page whose module is off is not drawn.
 */

const hero = (over: Partial<RenderedHero> = {}): RenderedHero => ({
    variant: "centered",
    heading: "Flowers cut this morning",
    cta: { label: "Shop the bouquets", href: "/shop", style: "primary" },
    secondaryCta: { label: "Book a workshop", href: "/book?service=tasting" },
    ...over,
});

const links = () =>
    screen.queryAllByRole("link").map((a) => a.textContent.trim());

describe("a hero's buttons follow the modules", () => {
    it("with the shop off: Book leads, and nothing goes to the shop", () => {
        render(<HeroSection content={hero()} routes={{ SHOP: "off" }} />);
        expect(links()).toEqual(["Book a workshop"]);
        expect(
            screen.getByRole("link", { name: "Book a workshop" }),
        ).toHaveAttribute("href", "/book?service=tasting");
    });

    it("with the shop off and no second button: no button at all", () => {
        render(
            <HeroSection
                content={hero({ secondaryCta: undefined })}
                routes={{ SHOP: "off", BOOK: "on" }}
            />,
        );
        expect(links()).toEqual([]);
        expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    });

    it("with bookings off: the second button is dropped, the main one kept", () => {
        expect(
            heroWithLiveActions(hero(), { BOOK: "off", SHOP: "on" }),
        ).toEqual({ ...hero(), secondaryCta: undefined });
    });

    it("with both on, or nothing known: both buttons, as before", () => {
        const content = hero();
        expect(heroWithLiveActions(content, { SHOP: "on", BOOK: "on" })).toBe(
            content,
        );
        expect(heroWithLiveActions(content, null)).toBe(content);
        expect(heroWithLiveActions(content, undefined)).toBe(content);
    });

    it("leaves a button to a page of the site's own alone", () => {
        const content = hero({
            cta: {
                label: "See the bouquets",
                href: "/products",
                style: "primary",
            },
        });
        expect(
            heroWithLiveActions(content, { SHOP: "off", BOOK: "off" }).cta,
        ).toEqual(content.cta);
    });

    it("the promoted second button takes the main one's style", () => {
        const next = heroWithLiveActions(
            hero({
                cta: { label: "Shop", href: "/checkout", style: "secondary" },
            }),
            { SHOP: "off" },
        );
        expect(next.cta).toEqual({
            label: "Book a workshop",
            href: "/book?service=tasting",
            style: "secondary",
        });
        expect(next.secondaryCta).toBeUndefined();
    });

    it("a live page passes the states through to its hero", () => {
        render(
            <PageSections
                sections={[{ type: "hero", content: hero() }]}
                routes={{ SHOP: "off" }}
            />,
        );
        expect(links()).toEqual(["Book a workshop"]);
    });
});

describe("a Big button follows the modules", () => {
    const band = (over: Partial<RenderedCtaSection> = {}) =>
        ({
            label: "Book a table",
            href: "/book",
            style: "primary",
            ...over,
        }) as RenderedCtaSection;

    it.each(["default", "split", "statement", "quiet"])(
        "%s: the band leaves the page when its page is off",
        (variant) => {
            const { container } = render(
                <CtaSection
                    content={band({ variant })}
                    routes={{ BOOK: "off" }}
                />,
            );
            expect(container.innerHTML).toBe("");
        },
    );

    it("stays with its module on, or nothing known", () => {
        render(<CtaSection content={band()} routes={{ BOOK: "on" }} />);
        expect(
            screen.getByRole("link", { name: "Book a table" }),
        ).toBeInTheDocument();
    });

    it("a call is never a route", () => {
        render(
            <CtaSection
                content={band({ href: "tel:00000001001" })}
                routes={{ BOOK: "off", SHOP: "off" }}
            />,
        );
        expect(screen.getByRole("link")).toBeInTheDocument();
    });
});

describe("the hero's Shelf (U4)", () => {
    const shelf = BLOCK_META.hero.fixtures.shelf as RenderedHero;

    it("draws one card for one product, three for three", () => {
        const one = render(
            <HeroSection
                content={shelf}
                products={SAMPLE_PRODUCTS.slice(0, 1)}
            />,
        );
        expect(
            one.container.querySelectorAll("[data-site-answer-panel=shelf] li"),
        ).toHaveLength(1);
        one.unmount();
        const three = render(
            <HeroSection
                content={shelf}
                products={SAMPLE_PRODUCTS.slice(0, 3)}
            />,
        );
        expect(
            three.container.querySelectorAll(
                "[data-site-answer-panel=shelf] li",
            ),
        ).toHaveLength(3);
        expect(
            screen.getByRole("link", {
                name: `View ${SAMPLE_PRODUCTS[0]?.name}`,
            }),
        ).toHaveAttribute("href", `/shop/${SAMPLE_PRODUCTS[0]?.slug}`);
    });

    it("never more than three, whatever the read gives", () => {
        const many = [
            ...SAMPLE_PRODUCTS,
            ...SAMPLE_PRODUCTS.map((p) => ({ ...p, slug: `${p.slug}-2` })),
        ];
        const { container } = render(
            <HeroSection content={shelf} products={many} />,
        );
        expect(
            container.querySelectorAll("[data-site-answer-panel=shelf] li"),
        ).toHaveLength(3);
    });

    it("an empty shelf on a site draws the Centered hero", () => {
        const { container } = render(
            <HeroSection content={shelf} siteId="site_1" products={[]} />,
        );
        expect(container.querySelector("[data-site-answer-panel]")).toBeNull();
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
            shelf.heading,
        );
    });

    it("on the editor's canvas says what will show", () => {
        render(<HeroSection content={shelf} />);
        expect(
            screen.getByText(/The products you pick show here/),
        ).toBeInTheDocument();
    });

    it("is offered as an Answer panel kind too", () => {
        const { container } = render(
            <HeroSection
                content={{
                    ...shelf,
                    variant: "answer",
                    panel: { kind: "shelf", productIds: ["a"] },
                }}
                products={SAMPLE_PRODUCTS.slice(0, 2)}
            />,
        );
        expect(
            container.querySelectorAll("[data-site-answer-panel=shelf] li"),
        ).toHaveLength(2);
    });
});
