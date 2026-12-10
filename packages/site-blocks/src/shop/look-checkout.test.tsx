import type { LookId } from "@saroh/block-contract";
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
    SignedInCustomer,
    SignInApi,
    SignInOptions,
} from "../account/api";
import type { CheckoutOutcome, OpenCheckout } from "../booking-flow/checkout";
import { SiteBusinessProvider } from "../site-business";
import type {
    CheckoutQuote,
    CheckoutStanding,
    CheckoutStarted,
    ShopCheckoutApi,
} from "./api";
import { writeBagDraft } from "./bag-draft-store";
import { addToBag } from "./bag-store";
import { EMPTY_DRAFT } from "./checkout-helpers";
import { gstinProblem, LookCheckout, pickupPhoneNote } from "./look-checkout";

/**
 * One checkout for every look (plan 2026-12-07-001 U9, board FTS-Checkout
 * A): the three steps, the pick-up phone, the GSTIN, "Pay ₹X" carrying on
 * after the code, and every payment state, under each look and with none
 * (Classic's frame, U16). Payment itself is faked at `openCheckout`.
 */

const push = vi.fn();
vi.mock("next/navigation", () => ({
    useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }),
    usePathname: () => "/checkout",
}));

const SITE = "site-cedar";
const ASHA: SignedInCustomer = {
    email: "asha.kumar@example.com",
    name: "Asha",
};

beforeEach(() => {
    push.mockReset();
    vi.stubGlobal(
        "fetch",
        vi.fn(() => Promise.resolve(new Response("{}", { status: 404 }))),
    );
    addToBag(SITE, { listingId: "l-candle", variantId: null, quantity: 2 });
});
afterEach(() => {
    cleanup();
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.replaceState({}, "", "/");
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

function quoting(body: { fulfilment?: string }): CheckoutQuote {
    const pickup = body.fulfilment === "PICKUP";
    return {
        currency: "INR",
        lines: [
            {
                listingId: "l-candle",
                variantId: null,
                slug: "candle",
                name: "Cedar candle",
                variantTitle: null,
                image: null,
                unitPrice: "280.00",
                quantity: 2,
                amount: "560.00",
                state: "ok",
                available: null,
            },
        ],
        ways: [
            { type: "PICKUP", label: "Pick-up", fee: null },
            { type: "LOCAL_DELIVERY", label: "Local delivery", fee: "40.00" },
        ],
        fulfilment: body.fulfilment ? (body.fulfilment as "PICKUP") : null,
        subtotal: "560.00",
        delivery: pickup || !body.fulfilment ? "0.00" : "40.00",
        total: pickup || !body.fulfilment ? "560.00" : "600.00",
        gst: "27.00",
        ready: !!body.fulfilment,
        payments: body.fulfilment
            ? [
                  { type: "ONLINE", label: "Pay online" },
                  {
                      type: "ON_HANDOVER",
                      label: pickup ? "Pay at pick-up" : "Pay on delivery",
                  },
              ]
            : [],
        pickup: { address: "3 Hill Road", hours: null },
    };
}

const STARTED: CheckoutStarted = {
    orderId: "o-1",
    orderNumber: "CW-1042",
    total: "560.00",
    currency: "INR",
    payment: {
        provider: "FAKE",
        amountCents: 56000,
        currency: "INR",
        providerIntentId: "fake_1",
        publicKey: null,
        clientParams: {},
    },
};

function makeApi(standing: CheckoutStanding["state"] = "placed") {
    const quote = vi.fn((body: { fulfilment?: string }) =>
        Promise.resolve({ ok: true as const, data: quoting(body) }),
    );
    const start = vi.fn(() =>
        Promise.resolve({ ok: true as const, data: STARTED }),
    );
    const stand = vi.fn(() =>
        Promise.resolve({
            ok: true as const,
            data: {
                orderNumber: "CW-1042",
                state: standing,
                total: "560.00",
                currency: "INR",
                message: null,
            },
        }),
    );
    const api: ShopCheckoutApi = { quote, start, standing: stand };
    return { api, start, stand };
}

/** A provider window that answers when told. */
function fakeWindow() {
    let finish: (o: CheckoutOutcome) => void = () => undefined;
    const openCheckout: OpenCheckout = vi.fn(() => ({
        outcome: new Promise<CheckoutOutcome>((resolve) => {
            finish = resolve;
        }),
        close: vi.fn(),
    }));
    return { openCheckout, finish: (o: CheckoutOutcome) => finish(o) };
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
    verifyCode: vi.fn(() =>
        Promise.resolve({ ok: true as const, customer: ASHA }),
    ),
};

function draw({
    look,
    api,
    customer = ASHA,
    openCheckout,
    taxSystem,
}: {
    look?: LookId;
    api: ShopCheckoutApi;
    customer?: SignedInCustomer | null;
    openCheckout?: OpenCheckout;
    taxSystem?: "gst" | "named-line";
}) {
    return render(
        <SiteBusinessProvider
            value={{
                country: null,
                address: "indian-state-and-pin",
                phoneNumbers: "indian",
                ...(taxSystem ? { taxSystem } : {}),
            }}
        >
            <LookCheckout
                look={look}
                site={SITE}
                businessName="Cedar & Wick"
                api={api}
                apiUrl="https://api.example.com"
                openCheckout={openCheckout}
                reach={{
                    phone: "+919876500000",
                    whatsapp: null,
                    email: null,
                }}
                account={{ customer, options: OPTIONS, signIn: SIGN_IN }}
            />
        </SiteBusinessProvider>,
    );
}

const button = () =>
    document.querySelector<HTMLButtonElement>("[data-place-order]");

/** The place button, which must be there. */
function placeIt(): HTMLButtonElement {
    const found = button();
    if (!found) throw new Error("no place button");
    return found;
}

async function press(el: Element) {
    await act(async () => {
        fireEvent.click(el);
        await Promise.resolve();
    });
}

/** Pick-up chosen with a phone, paid online: ready to press Pay. */
function pickupDraft() {
    writeBagDraft(SITE, {
        ...EMPTY_DRAFT,
        way: "PICKUP",
        pay: "ONLINE",
        address: { ...EMPTY_DRAFT.address, phone: "+919876543210" },
    });
}

describe("the rules", () => {
    it("asks a pick-up for a phone it can ring", () => {
        expect(pickupPhoneNote("")).toBe("Add a phone number for the pick-up.");
        expect(pickupPhoneNote("12")).toBe("Check the phone number.");
        expect(pickupPhoneNote("+919876543210")).toBeNull();
    });

    it("checks a GSTIN's shape, any case, and lets an empty one be", () => {
        expect(gstinProblem("")).toBeNull();
        expect(gstinProblem("29abcde1234f1z5")).toBeNull();
        expect(gstinProblem("29ABCDE1234")).toMatch(/15 letters and digits/);
    });
});

describe.each<LookId | undefined>(["folio", "quiet", "live", undefined])(
    "checkout under %s",
    (look) => {
        it("draws a skeleton until the bag is priced", async () => {
            const { api } = makeApi();
            draw({ look, api });
            expect(
                document.querySelector("[data-checkout-skeleton]"),
            ).not.toBeNull();
            await screen.findByRole("radiogroup", {
                name: "Pick-up or delivery",
            });
            expect(
                document.querySelector("[data-checkout-skeleton]"),
            ).toBeNull();
            expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
                "Check out",
            );
        });

        it("sets the order in a card: each line's name and Qty, then the subtotal (Checkout A)", async () => {
            const { api } = makeApi();
            draw({ look, api });
            const order = await screen.findByRole("complementary", {
                name: "Your order",
            });
            const [line] = within(order).getAllByRole("listitem");
            if (look) {
                expect(order.className).toContain("border-site-border");
                expect(order.className).not.toContain("border-t");
                expect(line).toHaveTextContent(/Cedar candle\s*Qty 2/);
                expect(within(order).getByText("Subtotal")).toBeVisible();
                expect(
                    within(order).getByRole("heading", { level: 2 }).className,
                ).toContain("1.625rem");
                expect(
                    screen.getByRole("heading", { level: 1 }).className,
                ).toContain("min-[700px]:text-left");
            } else {
                // Classic's order reads as it did.
                expect(line).toHaveTextContent("2 × Cedar candle");
                expect(within(order).queryByText("Subtotal")).toBeNull();
            }
        });

        it("pick-up with a phone: Pay ₹560, paid in the window, placed", async () => {
            const { api, start } = makeApi("placed");
            const pay = fakeWindow();
            draw({ look, api, openCheckout: pay.openCheckout });
            const ways = await screen.findByRole("radiogroup", {
                name: "Pick-up or delivery",
            });
            fireEvent.click(
                within(ways).getByRole("radio", { name: /Pick-up/ }),
            );
            expect(
                await screen.findByText("Add a phone number for the pick-up."),
            ).toBeInTheDocument();
            expect(button()).toBeDisabled();
            fireEvent.change(screen.getByLabelText(/^Phone/), {
                target: { value: "98765 43210" },
            });
            await waitFor(() => expect(button()).toBeEnabled());
            expect(button()).toHaveTextContent(/^Pay ₹560$/);
            await press(placeIt());
            expect(start).toHaveBeenCalledWith(
                expect.objectContaining({
                    fulfilment: "PICKUP",
                    phone: "+919876543210",
                }),
            );
            expect(
                screen.getByText("Finish paying in the payment window"),
            ).toBeInTheDocument();
            await act(async () => {
                pay.finish("paid");
                await Promise.resolve();
            });
            await waitFor(() =>
                expect(push).toHaveBeenCalledWith("/shop/order/o-1"),
            );
        });
    },
);

describe("your details", () => {
    it("signed out: Pay asks for the code, then carries on by itself", async () => {
        pickupDraft();
        const { api, start } = makeApi();
        const pay = fakeWindow();
        draw({
            look: "folio",
            api,
            customer: null,
            openCheckout: pay.openCheckout,
        });
        await screen.findByRole("radiogroup", { name: "How you'll pay" });
        expect(button()).toHaveTextContent(/^Pay ₹560$/);
        await press(placeIt());
        expect(start).not.toHaveBeenCalled();
        expect(
            screen.getByText("Enter the code we sent to place your order."),
        ).toBeInTheDocument();
        const email = screen.getByLabelText("Email");
        fireEvent.change(email, {
            target: { value: "asha.kumar@example.com" },
        });
        await act(async () => {
            fireEvent.blur(email);
            await Promise.resolve();
        });
        const code = await screen.findByLabelText("Code", { exact: true });
        await act(async () => {
            fireEvent.change(code, { target: { value: "123456" } });
            await Promise.resolve();
        });
        await waitFor(() => expect(start).toHaveBeenCalledTimes(1));
        expect(button()).toBeNull();
        expect(
            screen.getByText("Finish paying in the payment window"),
        ).toBeInTheDocument();
    });

    it("delivery with a GSTIN: checked, then sent upper-cased", async () => {
        writeBagDraft(SITE, {
            ...EMPTY_DRAFT,
            way: "LOCAL_DELIVERY",
            pay: "ON_HANDOVER",
            address: {
                ...EMPTY_DRAFT.address,
                name: "Asha",
                phone: "+919876543210",
                line1: "4 Lake View",
                city: "Kolkata",
                state: "West Bengal",
                postalCode: "700029",
            },
            saved: "typing",
        });
        const { api, start } = makeApi();
        draw({ look: "quiet", api });
        await screen.findByRole("radiogroup", { name: "How you'll pay" });
        fireEvent.click(
            screen.getByRole("button", {
                name: /Buying for a business\? Add your GSTIN/,
            }),
        );
        const field = screen.getByLabelText(/^GSTIN/);
        fireEvent.change(field, { target: { value: "29abcde1234" } });
        expect(field).toHaveAttribute("aria-invalid", "true");
        expect(button()).toBeDisabled();
        fireEvent.change(field, { target: { value: "29abcde1234f1z5" } });
        await waitFor(() => expect(button()).toBeEnabled());
        expect(button()).toHaveTextContent("Place order, pay ₹600 on delivery");
        await press(placeIt());
        const sent = start.mock.calls.at(0) as unknown[] | undefined;
        const body = sent?.[0] as Record<string, unknown> | undefined;
        expect(body?.fulfilment).toBe("LOCAL_DELIVERY");
        expect(body?.gstin).toBe("29ABCDE1234F1Z5");
        expect(body?.address).toMatchObject({ postalCode: "700029" });
        // A delivery's phone rides on its address, never top-level.
        expect(body).not.toHaveProperty("phone");
    });

    it("asks no GSTIN of a business that isn't under GST", async () => {
        pickupDraft();
        const { api } = makeApi();
        draw({ look: "live", api, taxSystem: "named-line" });
        await screen.findByRole("radiogroup", { name: "How you'll pay" });
        expect(screen.queryByText(/GSTIN/)).toBeNull();
    });

    it("starts a pick-up's phone on the one the business has for them", async () => {
        writeBagDraft(SITE, { ...EMPTY_DRAFT, way: "PICKUP", pay: "ONLINE" });
        const { api } = makeApi();
        draw({
            look: "folio",
            api,
            customer: { ...ASHA, phone: "+919812345678" },
        });
        await screen.findByRole("radiogroup", { name: "How you'll pay" });
        await waitFor(() => expect(button()).toBeEnabled());
    });
});

describe("paying", () => {
    async function payOnline(outcome: CheckoutOutcome, standing = "placed") {
        pickupDraft();
        const { api, stand } = makeApi(standing as CheckoutStanding["state"]);
        const pay = fakeWindow();
        draw({ look: "folio", api, openCheckout: pay.openCheckout });
        await screen.findByRole("radiogroup", { name: "How you'll pay" });
        await press(placeIt());
        await act(async () => {
            pay.finish(outcome);
            await Promise.resolve();
        });
        return { stand };
    }

    it("failed: says so above the button, with pay at pick-up and a call", async () => {
        await payOnline("failed");
        const alert = await screen.findByRole("alert");
        expect(alert).toHaveTextContent("The payment didn't go through");
        expect(alert).toHaveTextContent(/Nothing was taken/);
        expect(
            within(alert).getByRole("button", { name: /^Pay ₹560$/ }),
        ).toBeInTheDocument();
        expect(
            within(alert).getByRole("link", { name: /^Call/ }),
        ).toHaveAttribute("href", "tel:+919876500000");
        await press(
            within(alert).getByRole("button", {
                name: "Pay at pick-up instead",
            }),
        );
        await waitFor(() =>
            expect(button()).toHaveTextContent(
                "Place order, pay ₹560 at pick-up",
            ),
        );
    });

    it("window closed: nothing paid, and Pay again", async () => {
        await payOnline("closed");
        expect(
            await screen.findByText("The payment window closed"),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: /^Pay ₹560$/ }),
        ).toBeInTheDocument();
    });

    it("waiting: says so while the payment comes through", async () => {
        await payOnline("paid", "paying");
        expect(
            await screen.findByText("Waiting for your payment to come through"),
        ).toBeInTheDocument();
    });

    it("sold out while paying: says so, and the money is on its way back", async () => {
        await payOnline("paid", "refunding");
        const alert = await screen.findByRole("alert");
        expect(alert).toHaveTextContent("It sold out while you were paying");
        expect(push).not.toHaveBeenCalled();
        expect(window.localStorage.getItem(`saroh.checkout.${SITE}`)).toBe(
            null,
        );
        await press(screen.getByRole("button", { name: "Back to your order" }));
        expect(button()).not.toBeNull();
    });

    it("checkout closed: says nothing was ordered", async () => {
        await payOnline("paid", "closed");
        expect(
            await screen.findByText("This checkout has closed"),
        ).toBeInTheDocument();
    });
});

describe("what an earlier page left", () => {
    it("a payment being confirmed is asked about, then placed", async () => {
        window.localStorage.setItem(`saroh.checkout.${SITE}`, "o-old");
        const { api, stand } = makeApi("placed");
        draw({ look: "quiet", api });
        await waitFor(() => expect(stand).toHaveBeenCalledWith("o-old"));
        await waitFor(() =>
            expect(push).toHaveBeenCalledWith("/shop/order/o-old"),
        );
        expect(window.localStorage.getItem(`saroh.checkout.${SITE}`)).toBe(
            null,
        );
    });

    it("an old or broken draft and a broken pending id draw the page", async () => {
        window.sessionStorage.setItem(`saroh.bag-draft.${SITE}`, "{not json");
        window.localStorage.setItem(`saroh.checkout.${SITE}`, "../../x y");
        const { api, stand } = makeApi();
        draw({ look: "live", api });
        expect(
            await screen.findByRole("radiogroup", {
                name: "Pick-up or delivery",
            }),
        ).toBeInTheDocument();
        expect(stand).not.toHaveBeenCalled();
    });

    it("an old in-sheet draft (way, pay, address) is taken as it was", async () => {
        window.sessionStorage.setItem(
            `saroh.bag-draft.${SITE}`,
            JSON.stringify({
                way: "PICKUP",
                pay: "ON_HANDOVER",
                address: { phone: "+919876543210" },
                saved: null,
                code: null,
                checkout: { print: "{}", key: "old-key_1" },
            }),
        );
        const { api } = makeApi();
        draw({ look: "folio", api });
        await waitFor(() =>
            expect(button()).toHaveTextContent(
                "Place order, pay ₹560 at pick-up",
            ),
        );
        expect(button()).toBeEnabled();
    });
});

describe("a QR visit", () => {
    it("sends the code's source with the order", async () => {
        window.history.replaceState({}, "", "/checkout?src=qr-abc12");
        pickupDraft();
        const { api, start } = makeApi();
        draw({ look: "folio", api, openCheckout: fakeWindow().openCheckout });
        await screen.findByRole("radiogroup", { name: "How you'll pay" });
        await press(placeIt());
        expect(start).toHaveBeenCalledWith(
            expect.objectContaining({ source: "qr-abc12" }),
        );
    });
});

describe("a discount code in the order (D63)", () => {
    /** The quote with SAVE10 taking ₹56 off, and any other code refused. */
    function codeApi() {
        const quote = vi.fn(
            (body: { fulfilment?: string; discountCode?: string }) => {
                const code = body.discountCode;
                const discount =
                    code === undefined
                        ? null
                        : code === "SAVE10"
                          ? { code, applied: true as const, amount: "56.00" }
                          : {
                                code,
                                applied: false as const,
                                reason: "UNKNOWN",
                                message: "That code isn't one we have.",
                            };
                return Promise.resolve({
                    ok: true as const,
                    data: { ...quoting(body), discount },
                });
            },
        );
        const { api, start } = makeApi();
        return { api: { ...api, quote }, quote, start };
    }

    const order = () =>
        screen.findByRole("complementary", { name: "Your order" });

    it("applies a code, shows its saving, sends it, and takes it off", async () => {
        pickupDraft();
        const { api, quote, start } = codeApi();
        draw({ look: "folio", api, openCheckout: fakeWindow().openCheckout });
        const aside = await order();
        await press(
            within(aside).getByRole("button", { name: "Have a code?" }),
        );
        fireEvent.change(within(aside).getByLabelText("Discount code"), {
            target: { value: " save10 " },
        });
        await press(within(aside).getByRole("button", { name: "Apply" }));
        await waitFor(() =>
            expect(quote).toHaveBeenLastCalledWith(
                expect.objectContaining({ discountCode: "SAVE10" }),
            ),
        );
        expect(await within(aside).findByText(/−₹56/)).toBeVisible();
        await waitFor(() => expect(button()).toBeEnabled());
        await press(placeIt());
        expect(start).toHaveBeenCalledWith(
            expect.objectContaining({ discountCode: "SAVE10" }),
        );
    });

    it("takes an applied code off with Remove", async () => {
        pickupDraft();
        const { api, quote } = codeApi();
        draw({ look: "quiet", api });
        const aside = await order();
        await press(
            within(aside).getByRole("button", { name: "Have a code?" }),
        );
        fireEvent.change(within(aside).getByLabelText("Discount code"), {
            target: { value: "SAVE10" },
        });
        await press(within(aside).getByRole("button", { name: "Apply" }));
        await press(
            await within(aside).findByRole("button", {
                name: "Remove code SAVE10",
            }),
        );
        await waitFor(() =>
            expect(quote.mock.lastCall?.[0]).not.toHaveProperty("discountCode"),
        );
        await waitFor(() =>
            expect(within(aside).queryByText(/−₹56/)).toBeNull(),
        );
        expect(within(aside).getByLabelText("Discount code")).toHaveValue("");
    });

    it("says why a code is refused, under the field, and sends none", async () => {
        pickupDraft();
        const { api, start } = codeApi();
        draw({ api, openCheckout: fakeWindow().openCheckout });
        const aside = await order();
        await press(
            within(aside).getByRole("button", { name: "Have a code?" }),
        );
        await press(within(aside).getByRole("button", { name: "Apply" }));
        expect(within(aside).getByRole("alert")).toHaveTextContent(
            "Type your code first.",
        );
        fireEvent.change(within(aside).getByLabelText("Discount code"), {
            target: { value: "NOPE" },
        });
        await press(within(aside).getByRole("button", { name: "Apply" }));
        expect(
            await within(aside).findByText("That code isn't one we have."),
        ).toBeVisible();
        await waitFor(() => expect(button()).toBeEnabled());
        await press(placeIt());
        const [[sent]] = start.mock.calls as unknown as [[object]];
        expect(sent).not.toHaveProperty("discountCode");
    });
});
