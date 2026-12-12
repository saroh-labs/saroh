import type { LookId } from "@saroh/block-contract";
import { LOOK_IDS } from "@saroh/block-contract";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { SignInApi, SignInOptions } from "./account/api";
import type { BookingAccount } from "./booking-flow/booking-flow";
import { LookBookingFlow } from "./booking-flow/look-flow";
import {
    BOOKING_FRAME,
    bookStyles,
    FRAME_PILL,
    FRAME_RADII,
    LOOK_CHOICE,
    lookField,
    lookFieldBad,
    lookIcon,
    lookLink,
    lookOutline,
    lookPrimary,
    STEP_HEADING,
} from "./booking-flow/look-styles";
import type { BookingPageData } from "./booking-flow/model";
import {
    classicField,
    classicPrimary,
    classicTitle,
    optionClasses,
    quietButton,
} from "./booking-flow/styles";
import type { ProductPageData } from "./product/product-page";
import ProductPage from "./product/product-page";
import type { ShopListingCard } from "./product/shop-listing";
import { LookShopListing } from "./product/shop-listing-look";
import type { CheckoutQuote, ShopCheckoutApi } from "./shop/api";
import { addToBag, readBag } from "./shop/bag-store";
import { EMPTY_DRAFT } from "./shop/checkout-helpers";
import { LookAddToBag } from "./shop/look-add-to-bag";
import { LookBagSheet } from "./shop/look-bag";
import { LookCheckout } from "./shop/look-checkout";
import { LookOrderPlaced } from "./shop/look-placed";
import {
    SHOP_LABEL,
    SHOP_TITLE,
    shopChoice,
    shopDot,
    shopField,
    shopLink,
    shopOutline,
    shopPanel,
    shopPrimary,
    shopStyles,
} from "./shop/look-shop";

/**
 * The Classic frame (plan U16, KTD-1): with no look, the look screens (the
 * shop listing, a product's action, the bag, checkout, order placed and the
 * booking flow) draw in Classic's own shapes, from `--site-*` only, and
 * never a look's. Nothing routes Classic here yet (U6–U11 switch it); the
 * looks' own suites and pins, untouched, prove the looks did not move.
 */

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
    usePathname: () => "/shop",
}));

afterEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

const SITE = "site-classic";
/** Classic's corners; a look's buttons round with `rounded-site`. */
const CLASSIC_BUTTON = "rounded-[calc(var(--site-radius)+10px)]";
const CLASSIC_FIELD = "rounded-[calc(var(--site-radius)+8px)]";

/** Nothing on the page wears a look: no mark, no look-only shape. */
function noLook(root: ParentNode = document) {
    expect(root.querySelector("[data-site-look]")).toBeNull();
    expect(root.querySelector("[data-sheet-look]")).toBeNull();
    expect(root.querySelector("[data-shop-look]")).toBeNull();
    for (const el of Array.from(root.querySelectorAll("button, a, input"))) {
        // `rounded-site` is a look's button; Classic's corners are its own.
        expect(el.classList.contains("rounded-site")).toBe(false);
    }
}

const card = (over: Partial<ShopListingCard> = {}): ShopListingCard => ({
    slug: "candle",
    name: "Cedar candle",
    currency: "INR",
    price: "450.00",
    mrp: null,
    priceFrom: false,
    image: null,
    variantTitles: [],
    blurb: "200 g",
    categoryName: "Home",
    soldOut: false,
    listingId: "l-candle",
    bagVariantId: null,
    bagLeft: null,
    ...over,
});

const QUOTE: CheckoutQuote = {
    currency: "INR",
    lines: [
        {
            listingId: "l-candle",
            variantId: null,
            slug: "candle",
            name: "Cedar candle",
            variantTitle: null,
            image: null,
            unitPrice: "450.00",
            quantity: 1,
            amount: "450.00",
            state: "ok",
            available: null,
        },
    ],
    ways: [{ type: "PICKUP", label: "Pick-up", fee: null }],
    fulfilment: null,
    subtotal: "450.00",
    delivery: "0.00",
    total: "450.00",
    ready: false,
    payments: [],
    pickup: { address: "3 Hill Road", hours: null },
};

function makeApi(): ShopCheckoutApi {
    return {
        quote: vi.fn((body: { fulfilment?: string }) =>
            Promise.resolve({
                ok: true as const,
                data: body.fulfilment
                    ? {
                          ...QUOTE,
                          fulfilment: "PICKUP" as const,
                          ready: true,
                          payments: [
                              {
                                  type: "ON_HANDOVER" as const,
                                  label: "Pay at pick-up",
                              },
                          ],
                      }
                    : QUOTE,
            }),
        ),
        start: vi.fn(),
        standing: vi.fn(),
    };
}

const OPTIONS: SignInOptions = {
    businessName: "Cedar & Wick",
    phone: null,
    challenge: { required: false, siteKey: null },
};
const SIGN_IN: SignInApi = {
    requestCode: vi.fn(() =>
        Promise.resolve({ ok: true as const, resendAfterSeconds: 30 }),
    ),
    verifyCode: vi.fn(),
};

describe("the shop listing with no look", () => {
    it("draws Classic's title, grid and quiet Add to bag", () => {
        const { container } = render(
            <LookShopListing products={[card()]} bagSite={SITE} />,
        );
        expect(screen.getByRole("heading", { level: 1 })).toHaveClass(
            ...classicTitle.split(" "),
        );
        const add = screen.getByRole("button", {
            name: "Add Cedar candle to your bag",
        });
        // Classic's quiet button, as wide as the card and free to wrap in
        // a phone's two columns (plan U6): its own height and padding give
        // way to a 44px floor.
        expect(add).toHaveClass(
            ...quietButton
                .split(" ")
                .filter((c) => c !== "h-11" && c !== "px-4"),
            "min-h-11",
            "w-full",
        );
        expect(screen.getByRole("list")).toHaveClass("grid", "mt-8");
        noLook(container);
    });
});

describe("a product's action with no look", () => {
    const candle: ProductPageData = {
        name: "Cedar candle",
        currency: "INR",
        price: "450.00",
        mrp: null,
        categoryName: "Home",
        description: null,
        keyPoints: [],
        howToUse: null,
        materials: null,
        maker: null,
        warranty: null,
        returns: null,
        images: [],
        optionName: null,
        variants: [],
        stock: null,
        rating: null,
        reviews: [],
    };

    it("is Classic's filled button, and still adds to the bag", () => {
        render(
            <ProductPage
                product={candle}
                preview={false}
                action={<LookAddToBag site={SITE} listingId="l-candle" />}
            />,
        );
        const add = screen.getByRole("button", { name: /Add to bag/ });
        expect(add).toHaveClass(CLASSIC_BUTTON, "h-[52px]", "bg-site-accent");
        fireEvent.click(add);
        expect(readBag(SITE)).toEqual([
            { listingId: "l-candle", variantId: null, quantity: 1 },
        ]);
        noLook();
    });
});

describe("the bag with no look", () => {
    it("is Classic's sheet, its Check out Classic's button", async () => {
        render(
            <LookBagSheet
                site={SITE}
                items={[
                    { listingId: "l-candle", variantId: null, quantity: 1 },
                ]}
                api={makeApi()}
                draft={EMPTY_DRAFT}
                onDraft={() => undefined}
                checkoutHref="/checkout"
                onClose={() => undefined}
            />,
        );
        const sheet = screen.getByRole("dialog");
        const out = await within(sheet).findByRole("link", {
            name: /Check out/,
        });
        expect(out).toHaveClass(CLASSIC_BUTTON, "bg-site-accent");
        expect(
            within(sheet).getByRole("button", { name: "Close" }),
        ).toBeInTheDocument();
        noLook();
    });
});

describe("checkout with no look", () => {
    it("asks in Classic's option rows and fields, and places with Classic's button", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(() => Promise.resolve(new Response("{}", { status: 404 }))),
        );
        addToBag(SITE, { listingId: "l-candle", variantId: null, quantity: 1 });
        render(
            <LookCheckout
                site={SITE}
                businessName="Cedar & Wick"
                api={makeApi()}
                apiUrl="https://api.example.com"
                account={{
                    customer: null,
                    options: OPTIONS,
                    signIn: SIGN_IN,
                }}
            />,
        );
        const ways = await screen.findByRole("radiogroup", {
            name: "Pick-up or delivery",
        });
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
            "Check out",
        );
        const pickup = within(ways).getByRole("radio", { name: /Pick-up/ });
        expect(pickup).toHaveClass("min-h-[60px]");
        fireEvent.click(pickup);
        // The sign-in's email field is Classic's field.
        const email = await screen.findByLabelText("Email");
        expect(email).toHaveClass(CLASSIC_FIELD, "h-11", "text-base");
        await waitFor(() =>
            expect(document.querySelector("[data-place-order]")).toHaveClass(
                CLASSIC_BUTTON,
            ),
        );
        noLook();
    });
});

describe("order placed with no look", () => {
    it("titles in Classic's face and offers Classic's one filled button", () => {
        render(
            <LookOrderPlaced
                lookup={{
                    ok: true,
                    order: {
                        orderNumber: "CW-1042",
                        placedAt: "2026-10-19T13:12:00Z",
                        currency: "INR",
                        lines: [
                            {
                                name: "Cedar candle",
                                variant: null,
                                quantity: 1,
                                amount: "450.00",
                            },
                        ],
                        subtotal: "450.00",
                        delivery: null,
                        discount: null,
                        total: "450.00",
                        fulfilment: {
                            type: "PICKUP",
                            label: "Pick-up",
                            pickup: {
                                name: "Cedar & Wick",
                                address: "3 Hill Road",
                                hours: null,
                            },
                            deliverTo: null,
                        },
                        refunded: false,
                        toPay: "Pay at pick-up",
                        reach: null,
                        email: "asha.kumar@example.com",
                    },
                }}
                businessName="Cedar & Wick"
                ordersHref="/account/orders?order=o-1"
            />,
        );
        expect(screen.getByRole("heading", { level: 1 })).toHaveClass(
            ...classicTitle.split(" "),
        );
        const filled = document.querySelectorAll("a.bg-site-accent");
        expect(filled).toHaveLength(1);
        expect(filled[0]).toHaveClass(CLASSIC_BUTTON);
        noLook();
    });
});

describe("booking with no look", () => {
    const PAGE: BookingPageData = {
        businessName: "Cedar Studio",
        open: true,
        timezone: "Asia/Kolkata",
        payOnline: false,
        rules: {
            bookAheadDays: 21,
            latestBookingMinutes: 60,
            freeCancelHours: 6,
        },
        services: [
            {
                id: "svc_private",
                name: "Private session",
                description: null,
                durationMinutes: 60,
                kind: "one",
                capacity: 1,
                priceCents: 250_000,
                currency: "INR",
                online: false,
                staff: ["Meera Iyer"],
            },
        ],
    };
    const account: BookingAccount = {
        customer: null,
        options: OPTIONS,
        signIn: SIGN_IN,
        book: vi.fn(),
        signOut: vi.fn(),
    };

    it("draws board C's frame in Classic's shapes, its corners left alone (U11)", () => {
        window.history.replaceState(null, "", "/book");
        vi.stubGlobal(
            "fetch",
            vi.fn(() => Promise.resolve(new Response("{}", { status: 404 }))),
        );
        const { container } = render(
            <LookBookingFlow
                siteId="site_1"
                page={PAGE}
                apiUrl="https://api.test"
                account={account}
            />,
        );
        const frame = container.querySelector('[data-booking-frame="sheets"]');
        expect(frame).not.toBeNull();
        // No look moves Classic's corners or keeps a pill.
        expect(container.querySelector("[style*='--site-radius']")).toBeNull();
        expect(
            container.querySelector("[style*='--site-book-pill']"),
        ).toBeNull();
        const choice = screen.getByRole("radio", { name: /Private session/ });
        expect(choice).toHaveClass(CLASSIC_BUTTON, "min-h-[60px]");
        // Board C: the step's button once something is picked.
        fireEvent.click(choice);
        const action = container.querySelector("[data-booking-action]");
        expect(action).toHaveClass(CLASSIC_BUTTON, "h-[52px]");
        expect(screen.getByRole("button", { name: "Close" })).toHaveClass(
            "size-11",
            "rounded-full",
        );
        noLook(container);
    });
});

describe("a look's shapes are the ones it always had", () => {
    it.each(LOOK_IDS as readonly LookId[])("%s", (look) => {
        const shop = shopStyles(look);
        expect(shop.primary(true)).toBe(shopPrimary(true));
        expect(shop.primary()).toBe(shopPrimary());
        expect(shop.outline).toBe(shopOutline);
        expect(shop.link).toBe(shopLink);
        expect(shop.field).toBe(shopField);
        expect(shop.label).toBe(SHOP_LABEL);
        expect(shop.title).toBe(SHOP_TITLE[look]);
        expect(shop.panel).toBe(shopPanel(look));
        expect(shop.choice).toBe(shopChoice);
        expect(shop.dot).toBe(shopDot);

        const book = bookStyles(look);
        expect(book.primary).toBe(lookPrimary);
        expect(book.outline).toBe(lookOutline);
        expect(book.link).toBe(lookLink);
        expect(book.icon).toBe(lookIcon);
        expect(book.field).toBe(lookField);
        expect(book.fieldBad).toBe(lookFieldBad);
        expect(book.choice).toBe(LOOK_CHOICE[look]);
        expect(book.heading).toBe(STEP_HEADING[look]);
        // Board C draws every look (U11); each look's own frame is parked.
        expect(book.frame).toBe(BOOKING_FRAME);
        expect(book.pill).toBe(FRAME_PILL);
        expect(book.radii).toBe(FRAME_RADII);
    });

    it("and no look is Classic's", () => {
        expect(shopStyles().primary(false)).toBe(classicPrimary(false));
        expect(shopStyles().field).toBe(classicField);
        expect(shopStyles().choice).toBe(optionClasses);
        expect(bookStyles().frame).toBe(BOOKING_FRAME);
        expect(bookStyles().radii).toBeUndefined();
    });
});
