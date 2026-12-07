import type { LookId } from "@saroh/block-contract";
import { LOOK_IDS } from "@saroh/block-contract";
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ProductPageData } from "../product/product-page";
import ProductPage from "../product/product-page";
import { ProductPageSkeleton } from "../product/product-page-skeleton";
import { StickyActions } from "../sticky-actions";
import { viewport } from "../test-viewport";
import { addToBag, onOpenBag, readBag } from "./bag-store";
import { LookAddToBag } from "./look-add-to-bag";

/**
 * The product page's action (plan 2026-12-07 U7, board FTS-Product A):
 * a quantity then Add, Added · View bag, Buy now to the checkout, pre-order,
 * and the phone's one fixed bar.
 */

const push = vi.fn();
vi.mock("next/navigation", () => ({
    useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }),
    usePathname: () => "/shop",
}));

const SITE = "site-u7";
const LOOKS = LOOK_IDS as readonly LookId[];

/** A stand-in for the browser's IntersectionObserver a test drives. */
class FakeObserver {
    static all: FakeObserver[] = [];
    readonly watched = new Set<Element>();
    constructor(
        readonly callback: (
            entries: { target: Element; isIntersecting: boolean }[],
        ) => void,
    ) {
        FakeObserver.all.push(this);
    }
    observe(el: Element) {
        this.watched.add(el);
    }
    unobserve(el: Element) {
        this.watched.delete(el);
    }
    disconnect() {
        this.watched.clear();
    }
    static see(el: Element, on: boolean) {
        for (const io of FakeObserver.all)
            if (io.watched.has(el))
                io.callback([{ target: el, isIntersecting: on }]);
    }
}

const candle: ProductPageData = {
    name: "Cedar candle",
    currency: "INR",
    price: "500.00",
    gst: {
        mode: "INCLUDED",
        rate: "18",
        listCents: 50000,
        gstCents: 7627,
        payCents: 50000,
    },
    mrp: null,
    categoryName: "Candles",
    description: "<p>Poured by hand.</p>",
    keyPoints: [],
    howToUse: null,
    materials: "Soy wax, cedar oil",
    maker: null,
    warranty: null,
    returns: "Unopened, within 7 days",
    images: [
        { id: "i-small", url: "https://img.test/small.jpg", alt: "Small jar" },
        { id: "i-large", url: "https://img.test/large.jpg", alt: "Large jar" },
    ],
    optionName: "Size",
    variants: [
        {
            id: "v-small",
            title: "Small",
            price: null,
            mrp: null,
            imageId: "i-small",
            stock: "IN_STOCK",
            left: null,
        },
        {
            id: "v-large",
            title: "Large",
            price: "900.00",
            gst: {
                mode: "INCLUDED",
                rate: "18",
                listCents: 90000,
                gstCents: 13729,
                payCents: 90000,
            },
            mrp: "1000.00",
            imageId: "i-large",
            stock: "LOW",
            left: 2,
        },
        {
            id: "v-gift",
            title: "Gift set",
            price: "1500.00",
            mrp: null,
            imageId: null,
            stock: "SOLD_OUT",
            left: 0,
        },
    ],
    stock: null,
    rating: { average: 4.5, count: 1 },
    reviews: [
        {
            id: "r1",
            rating: 5,
            body: "Burns evenly.",
            displayName: "A buyer",
            variantTitle: "Small",
            reply: null,
            dateLabel: "1 Dec",
        },
    ],
};

function page(
    look: LookId | undefined,
    product: ProductPageData = candle,
    extra: React.ReactNode = null,
) {
    return render(
        <>
            <main>
                <ProductPage
                    product={product}
                    preview={false}
                    look={look}
                    action={
                        <LookAddToBag
                            look={look}
                            site={SITE}
                            listingId="l-candle"
                            askHref="/contact"
                        />
                    }
                />
            </main>
            {extra}
        </>,
    );
}

/** One element, or the test fails here. */
function one<T>(found: T | null | undefined): T {
    if (found == null) throw new Error("not found");
    return found;
}

const mainAdd = () =>
    one(
        screen
            .getAllByRole("button", { name: /^(Add to bag|Pre-order|Added)/ })
            .find((b) => b.hasAttribute("data-site-primary")),
    );

beforeEach(() => {
    push.mockReset();
});
afterEach(() => {
    cleanup();
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
    vi.unstubAllGlobals();
    FakeObserver.all = [];
    document.documentElement.removeAttribute("data-site-primary");
    document.documentElement.removeAttribute("data-site-bar");
});

describe.each(LOOKS)("the product page's action under %s", (look) => {
    it("an option changes the price, photo, stock and the GST line", () => {
        page(look);
        expect(mainAdd()).toHaveTextContent("Add to bag · ₹500");
        expect(screen.getByText(/includes ₹76\.27 GST/i)).toBeInTheDocument();
        // Each option card names its price.
        expect(screen.getByRole("radio", { name: /^Large ₹900/ })).toBeTruthy();
        fireEvent.click(screen.getByRole("radio", { name: /^Large/ }));
        expect(mainAdd()).toHaveTextContent("Add to bag · ₹900");
        expect(screen.getByText(/includes ₹137\.29 GST/i)).toBeInTheDocument();
        expect(screen.getByText("Only 2 left")).toBeInTheDocument();
        expect(screen.getByRole("img", { name: "Large jar" })).toBeTruthy();
    });

    it("adds the quantity chosen, then is Added · View bag", () => {
        const opened = vi.fn();
        const stop = onOpenBag(opened);
        page(look);
        fireEvent.click(screen.getByRole("button", { name: "One more" }));
        expect(mainAdd()).toHaveTextContent("Add to bag · ₹1,000");
        fireEvent.click(mainAdd());
        expect(readBag(SITE)).toEqual([
            { listingId: "l-candle", variantId: "v-small", quantity: 2 },
        ]);
        expect(mainAdd()).toHaveTextContent("Added · View bag");
        fireEvent.click(mainAdd());
        expect(opened).toHaveBeenCalledTimes(1);
        // A new quantity is a new Add.
        fireEvent.click(screen.getByRole("button", { name: "One fewer" }));
        expect(mainAdd()).toHaveTextContent("Add to bag · ₹500");
        stop();
    });

    it("never offers more than are left", () => {
        page(look);
        fireEvent.click(screen.getByRole("radio", { name: /^Large/ }));
        const more = screen.getByRole("button", { name: "One more" });
        fireEvent.click(more);
        expect(more).toBeDisabled();
    });

    it("Buy now adds that line, keeps the bag's others and lands on the checkout with the QR source", () => {
        window.history.replaceState(null, "", "/shop/cedar?src=qr-ab12");
        addToBag(SITE, { listingId: "l-other", variantId: null, quantity: 1 });
        page(look);
        fireEvent.click(screen.getByRole("button", { name: "Buy now" }));
        expect(readBag(SITE)).toEqual([
            { listingId: "l-other", variantId: null, quantity: 1 },
            { listingId: "l-candle", variantId: "v-small", quantity: 1 },
        ]);
        expect(push).toHaveBeenCalledWith("/checkout?src=qr-ab12");
    });

    it("a sold-out option of a normal product: no button, the ways to ask", () => {
        page(look);
        fireEvent.click(screen.getByRole("radio", { name: /^Gift set/ }));
        expect(screen.getAllByText("Sold out").length).toBeGreaterThan(0);
        expect(screen.queryByRole("button", { name: /Add to bag/ })).toBeNull();
        expect(screen.queryByRole("button", { name: "Buy now" })).toBeNull();
        expect(
            screen.getByRole("link", { name: "Ask about Cedar candle" }),
        ).toBeInTheDocument();
    });

    it("a sold-out option of a pre-order product: Pre-order, and when it ships", () => {
        page(look, { ...candle, preOrder: { shipsFrom: "2027-01-12" } });
        fireEvent.click(screen.getByRole("radio", { name: /^Gift set/ }));
        expect(mainAdd()).toHaveTextContent("Pre-order · ₹1,500");
        expect(screen.getByText("Ships from 12 Jan")).toBeInTheDocument();
        fireEvent.click(mainAdd());
        expect(readBag(SITE)).toEqual([
            { listingId: "l-candle", variantId: "v-gift", quantity: 1 },
        ]);
    });

    it("no photos: the words lead; ingredients, returns and reviews show", () => {
        const { container } = page(look, { ...candle, images: [] });
        expect(
            container.querySelector('[data-product-layout="words"]'),
        ).not.toBeNull();
        expect(screen.getByText("Soy wax, cedar oil")).toBeInTheDocument();
        expect(screen.getByText("Unopened, within 7 days")).toBeInTheDocument();
        expect(screen.getByText("Burns evenly.")).toBeInTheDocument();
    });
});

describe("the phone's one fixed bar", () => {
    beforeEach(() => {
        viewport("phone");
        vi.stubGlobal("IntersectionObserver", FakeObserver);
    });

    const bars = () => document.querySelectorAll("[data-site-chrome-bar]");

    it("shows only while the page's own button is off screen, and never with a sheet open", async () => {
        page("quiet");
        const own = one(mainAdd().closest("[class*='grid']"));
        expect(bars()).toHaveLength(0);
        act(() => FakeObserver.see(own, false));
        expect(bars()).toHaveLength(1);
        // The bag opens: the bar goes.
        const sheet = document.createElement("div");
        sheet.setAttribute("role", "dialog");
        sheet.setAttribute("aria-modal", "true");
        await act(() => Promise.resolve(document.body.appendChild(sheet)));
        expect(bars()).toHaveLength(0);
        // It closes: the bar is back.
        await act(() => Promise.resolve(sheet.remove()));
        expect(bars()).toHaveLength(1);
        act(() => FakeObserver.see(own, true));
        expect(bars()).toHaveLength(0);
    });

    it("under Live, the dock gives way to the product's bar: one bar at a time", async () => {
        page(
            "live",
            candle,
            <StickyActions
                look="live"
                action={{ href: "/book", label: "Book" }}
                dock={[
                    { key: "home", label: "Home", href: "/", icon: "home" },
                    { key: "shop", label: "Shop", href: "/shop", icon: "shop" },
                ]}
            />,
        );
        const own = one(mainAdd().closest("[class*='grid']"));
        // The page's button in view: at most the dock.
        act(() => FakeObserver.see(own, true));
        expect(bars().length).toBeLessThanOrEqual(1);
        act(() => FakeObserver.see(own, false));
        // Let the chrome's rescan (a frame later) run.
        await act(
            () => new Promise((done) => requestAnimationFrame(() => done(0))),
        );
        expect(bars()).toHaveLength(1);
        expect(bars()[0]).toHaveAttribute("data-site-chrome-bar", "product");
    });
});

describe("with no look (Classic's frame, not yet routed)", () => {
    it("renders the same action in Classic's shapes", () => {
        page(undefined);
        fireEvent.click(screen.getByRole("button", { name: "One more" }));
        fireEvent.click(mainAdd());
        expect(readBag(SITE)).toEqual([
            { listingId: "l-candle", variantId: "v-small", quantity: 2 },
        ]);
        expect(screen.getByRole("button", { name: "Buy now" })).toBeTruthy();
    });
});

describe("the product page's skeleton", () => {
    it("holds the photo and the buy column, as the page lays them out", () => {
        const { container } = render(<ProductPageSkeleton />);
        const grid = container.querySelector("[data-product-layout]");
        expect(grid).toHaveAttribute("data-product-layout", "photos");
        expect(grid?.className).toContain(
            "md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]",
        );
        expect(container.querySelector('[role="status"]')).toHaveTextContent(
            "Loading the product",
        );
    });
});
