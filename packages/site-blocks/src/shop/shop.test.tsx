import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import EnquirySection from "../blocks/enquiry";
import type { ProductPageData } from "../product/product-page";
import ProductPage from "../product/product-page";
import { askAboutHref, AskAboutOrdering } from "./ask-about-ordering";
import { parseBagDraft } from "./bag-draft-store";
import { EMPTY_DRAFT } from "./checkout-helpers";
import { LookAddToBag } from "./look-add-to-bag";

/**
 * The shop's product action on a merchant's site (G13): "Ask about
 * ordering", the visit's bag draft, and GST on the product's button. The
 * bag drawer, `/checkout` and Order placed are `looks-shop.test.tsx`,
 * `look-checkout.test.tsx` and `look-placed.test.tsx`, for every look and
 * Classic (DEC-289).
 */

afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
});

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
    usePathname: () => "/shop",
}));

const SITE = "site-rye";

const bread: ProductPageData = {
    name: "Sourdough",
    currency: "INR",
    price: "250.00",
    mrp: null,
    categoryName: null,
    description: null,
    keyPoints: [],
    howToUse: null,
    materials: null,
    maker: null,
    warranty: null,
    returns: null,
    images: [],
    optionName: "Size",
    variants: [
        {
            id: "v-small",
            title: "Small",
            price: "180.00",
            mrp: null,
            imageId: null,
            stock: "IN_STOCK",
            left: null,
        },
        {
            id: "v-large",
            title: "Large",
            price: null,
            mrp: null,
            imageId: null,
            stock: "SOLD_OUT",
            left: null,
        },
    ],
    stock: null,
    rating: null,
    reviews: [],
};

describe("Ask about ordering", () => {
    it("opens the enquiry form with the product and option named", () => {
        render(
            <ProductPage
                product={bread}
                preview={false}
                action={
                    <AskAboutOrdering
                        enquiryHref="/contact"
                        phone={null}
                        businessName="Rye & Co."
                    />
                }
            />,
        );
        expect(
            screen.getByRole("link", { name: "Ask about ordering" }),
        ).toHaveAttribute("href", "/contact?about=Sourdough%20(Small)#enquiry");
    });

    it("builds the address onto a path that has a query or an anchor", () => {
        expect(askAboutHref("/?x=1#form", "Bread")).toBe(
            "/?x=1&about=Bread#form",
        );
    });

    it("offers a call where there is no form, and nothing with neither", () => {
        const { unmount } = render(
            <ProductPage
                product={bread}
                preview={false}
                action={
                    <AskAboutOrdering
                        enquiryHref={null}
                        phone="+918040992210"
                        businessName="Rye & Co."
                    />
                }
            />,
        );
        expect(
            screen.getByRole("link", { name: "Call to order" }),
        ).toHaveAttribute("href", "tel:+918040992210");
        unmount();
        render(
            <ProductPage
                product={bread}
                preview={false}
                action={
                    <AskAboutOrdering
                        enquiryHref={null}
                        phone={null}
                        businessName="Rye & Co."
                    />
                }
            />,
        );
        expect(screen.queryByRole("link")).toBeNull();
    });

    it("starts the enquiry's message with the product it names", async () => {
        window.history.pushState({}, "", "/contact?about=Sourdough%20(Small)");
        render(
            <EnquirySection
                content={{
                    title: "Get in touch",
                    formId: "form-1",
                    fields: [
                        { name: "email", label: "Email", type: "email" },
                        { name: "message", label: "Message", type: "textarea" },
                    ],
                }}
            />,
        );
        await waitFor(() =>
            expect(screen.getByLabelText("Message")).toHaveValue(
                "I'd like to order Sourdough (Small). ",
            ),
        );
        window.history.pushState({}, "", "/");
    });
});

describe("parseBagDraft", () => {
    it("reads nothing kept, and anything strange, as an empty draft", () => {
        expect(parseBagDraft(null)).toEqual(EMPTY_DRAFT);
        expect(parseBagDraft("not json")).toEqual(EMPTY_DRAFT);
        expect(parseBagDraft("[1,2]")).toEqual(EMPTY_DRAFT);
        expect(parseBagDraft('"text"')).toEqual(EMPTY_DRAFT);
    });

    it("keeps only what it knows, field by field", () => {
        const draft = parseBagDraft(
            JSON.stringify({
                way: "TELEPORT",
                pay: "ON_HANDOVER",
                address: {
                    line1: "12 Hill Road",
                    city: 7,
                    postalCode: "4".repeat(500),
                    extra: "no",
                },
                code: "save 10!",
                checkout: { print: "{}", key: "not a key" },
                source: "qr-h7c",
            }),
        );
        expect(draft.way).toBeNull();
        expect(draft.pay).toBe("ON_HANDOVER");
        expect(draft.address.line1).toBe("12 Hill Road");
        expect(draft.address.city).toBe("");
        expect(draft.address.postalCode).toHaveLength(200);
        expect(draft.address).not.toHaveProperty("extra");
        expect(draft.code).toBeNull();
        expect(draft.checkout).toBeNull();
        expect(draft).not.toHaveProperty("source");
        expect(draft.saved).toBeNull();
    });

    it("keeps whether the address is their last one, and reads a typed state as the list names it", () => {
        const draft = parseBagDraft(
            JSON.stringify({
                saved: "shown",
                address: { line1: "12 Hill Road", state: " orissa" },
            }),
        );
        expect(draft.saved).toBe("shown");
        expect(draft.address.state).toBe("Odisha");
        expect(
            parseBagDraft(JSON.stringify({ saved: "yes" })).saved,
        ).toBeNull();
        expect(
            parseBagDraft(JSON.stringify({ address: { state: "Atlantis" } }))
                .address.state,
        ).toBe("");
    });
});

describe("GST on the product's button", () => {
    it("leads with the amount to pay beside a struck-through MRP when GST comes on top", () => {
        const { container } = render(
            <ProductPage
                product={{
                    ...bread,
                    gst: null,
                    saving: null,
                    variants: bread.variants.map((v) => ({
                        ...v,
                        mrp: "200.00",
                        // ₹180 + 5% is ₹189 to pay: 5% off an MRP of ₹200.
                        saving: { mrp: "200.00", percent: 5 },
                        gst: {
                            mode: "ADDED" as const,
                            rate: "5",
                            listCents: 18000,
                            gstCents: 900,
                            payCents: 18900,
                        },
                    })),
                }}
                preview={false}
                action={<LookAddToBag site={SITE} listingId="l-bread" />}
            />,
        );
        // The big figure is what is paid, so "5% off" is true of it.
        expect(container.querySelector("[data-price-lead]")?.textContent).toBe(
            "₹189",
        );
        expect(container.querySelector("[data-price-off]")?.textContent).toBe(
            "5% off",
        );
        // And the price before GST is said in full under it.
        expect(container.querySelector("[data-price-gst]")?.textContent).toBe(
            "₹180 + ₹9 GST (5%)",
        );
    });

    it("names the amount to pay on Add to bag when GST comes on top of the price", () => {
        render(
            <ProductPage
                product={{
                    ...bread,
                    gst: null,
                    variants: bread.variants.map((v) => ({
                        ...v,
                        gst: {
                            mode: "ADDED" as const,
                            rate: "5",
                            listCents: 18000,
                            gstCents: 900,
                            payCents: 18900,
                        },
                    })),
                }}
                preview={false}
                action={<LookAddToBag site={SITE} listingId="l-bread" />}
            />,
        );
        expect(
            // ₹180 + 5%: the button that takes money says the whole of it.
            screen.getByRole("button", { name: "Add to bag · ₹189" }),
        ).toBeInTheDocument();
    });
});
