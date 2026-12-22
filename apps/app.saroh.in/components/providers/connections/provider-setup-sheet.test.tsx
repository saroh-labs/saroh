// @vitest-environment jsdom
/**
 * Connecting a payment provider, a step at a time (#36, DEC-063): the API
 * keys, checked with the provider before going on; where it sends payment
 * updates, the address shown in full with Copy and the events to tick;
 * then, for Razorpay and Stripe, the webhook signing secret. Nothing is
 * saved until the last step, and a connected provider's keys change in one.
 *
 * `react-dom/client` + `act` directly, as the other component tests do.
 */
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
    ConnectedPaymentProvider,
    PaymentWebhookSetup,
} from "@/lib/providers/service";

import { ProviderSetupSheet } from "./provider-setup-sheet";

const connectPaymentProvider = vi.fn();
const checkPaymentKeys = vi.fn();
const setStripeCheckoutStyle = vi.fn();
const saved = vi.fn();
vi.mock("@/lib/settings/use-settings", () => ({
    useSettingsSave: () => ({ orgId: undefined, saved }),
    asOrg: () => [],
}));
// Messages off: WhatsApp still connects here (DEC-306).
vi.mock("@/lib/modules/use-modules", () => ({
    useModulesScreen: () => ({ data: { modules: [] } }),
}));
vi.mock("@/lib/providers/actions", () => ({
    checkPaymentKeys: (...args: unknown[]) =>
        checkPaymentKeys(...args) as unknown,
    connectPaymentProvider: (...args: unknown[]) =>
        connectPaymentProvider(...args) as unknown,
    setStripeCheckoutStyle: (...args: unknown[]) =>
        setStripeCheckoutStyle(...args) as unknown,
    disconnectPaymentProvider: vi.fn(),
    connectCommsProvider: vi.fn(),
    disconnectCommsProvider: vi.fn(),
}));

// The business-details step (DEC-068) is pinned in its own test.
vi.mock("@/lib/organizations/settings-actions", () => ({
    readBusinessDetails: vi.fn(),
    saveOrganizationSettings: vi.fn(),
}));

// Which edition this is (DEC-204): its profile lists the payment providers.
const edition = vi.hoisted((): { name: "INDIA" | "GLOBAL" } => ({
    name: "INDIA",
}));
vi.mock("@/lib/edition", async (actual) => {
    const { editionProfile } = await import("@saroh/edition");
    return {
        ...(await actual<object>()),
        get PROFILE() {
            return editionProfile(edition.name);
        },
    };
});

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh }),
}));

const showSuccess = vi.fn();
const showError = vi.fn();
vi.mock("@saroh/ui/toast", () => ({
    showSuccess: (...args: unknown[]) => showSuccess(...args) as unknown,
    showError: (...args: unknown[]) => showError(...args) as unknown,
}));

const writeText = vi.fn(() => Promise.resolve());

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
    (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    Object.defineProperty(navigator, "clipboard", {
        value: { writeText },
        configurable: true,
    });
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    edition.name = "INDIA";
    checkPaymentKeys.mockReset();
    checkPaymentKeys.mockResolvedValue({ ok: true, data: { accepted: true } });
    connectPaymentProvider.mockReset();
    for (const fn of [
        saved,
        connectPaymentProvider,
        setStripeCheckoutStyle,
        refresh,
        showSuccess,
        showError,
        writeText,
    ]) {
        fn.mockClear();
    }
});

afterEach(() => {
    act(() => root.unmount());
    host.remove();
    document.body.innerHTML = "";
});

const URL_RZP = "https://api.saroh.in/public/webhooks/razorpay/org_1";
const HOOKS: PaymentWebhookSetup[] = [
    {
        provider: "RAZORPAY",
        url: URL_RZP,
        events: [
            "payment.captured",
            "payment.failed",
            "order.paid",
            "refund.processed",
            "refund.failed",
        ],
        secretRequired: true,
        lastReceivedAt: null,
    },
    {
        provider: "CASHFREE",
        url: "https://api.saroh.in/public/webhooks/cashfree/org_1",
        events: ["PAYMENT_SUCCESS_WEBHOOK"],
        secretRequired: false,
        lastReceivedAt: null,
    },
];

function open(
    provider: "RAZORPAY" | "CASHFREE" | "STRIPE" | undefined,
    over: {
        connected?: ConnectedPaymentProvider[];
        webhooks?: PaymentWebhookSetup[] | null;
    } = {},
) {
    act(() => {
        root.render(
            <ProviderSetupSheet
                kind="payments"
                label={provider ?? "Payments"}
                trigger="Connect"
                urgent={false}
                provider={provider}
                connected={over.connected ?? []}
                webhooks={over.webhooks === undefined ? HOOKS : over.webhooks}
            />,
        );
    });
    const trigger = host.querySelector("button");
    if (!trigger) throw new Error("No trigger");
    act(() => trigger.click());
}

const dialog = () => {
    const el = document.querySelector('[role="dialog"]');
    if (!el) throw new Error("Dialog is not open");
    return el as HTMLElement;
};
const text = () => dialog().textContent;

/** A field by its label: an input, or the lines a shown secret is drawn on. */
function byLabel(label: string): HTMLInputElement {
    const lab = Array.from(dialog().querySelectorAll("label")).find((l) =>
        l.textContent.trim().startsWith(label),
    );
    const id = lab?.getAttribute("for");
    const el = id ? document.getElementById(id) : null;
    if (!el) throw new Error(`No field labelled ${label}`);
    return el as HTMLInputElement;
}

function button(name: RegExp): HTMLButtonElement {
    const hit = Array.from(dialog().querySelectorAll("button")).find((b) =>
        name.test((b.getAttribute("aria-label") ?? "") + " " + b.textContent),
    );
    if (!hit) throw new Error(`No button ${name}`);
    return hit;
}

function typeInto(el: HTMLInputElement, value: string) {
    act(() => {
        Object.getOwnPropertyDescriptor(
            Object.getPrototypeOf(el) as object,
            "value",
        )?.set?.call(el, value);
        el.dispatchEvent(new Event("input", { bubbles: true }));
    });
}

/** The sheet's own button, whatever this step calls it. */
const primary = () =>
    button(/^ (Continue|Save keys|Connect (Razorpay|Cashfree|Stripe))$/);

async function press(which: () => HTMLButtonElement = primary) {
    await act(async () => {
        which().click();
        await new Promise((resolve) => setTimeout(resolve, 0));
    });
}

const address = () =>
    dialog().querySelector("[data-webhook-url]")?.textContent ?? null;

const LIVE_RZP: ConnectedPaymentProvider = {
    id: "mpp_1",
    provider: "RAZORPAY",
    status: "CONNECTED",
    publicKey: "rzp_live_AbC123",
    webhookSecretMissing: false,
    updatedAt: "",
};

/** Razorpay's keys typed and accepted: now on the webhook step. */
async function pastKeys(keyId = "rzp_live_AbC123") {
    typeInto(byLabel("Key ID"), keyId);
    typeInto(byLabel("Key secret"), "super-secret-value");
    await press();
}

describe("connecting Razorpay, a step at a time", () => {
    it("opens on the keys alone, named for its provider, with no picker", () => {
        open("RAZORPAY");
        const t = text();
        expect(t).toContain("Connect Razorpay");
        expect(t).toContain("Step 1 of 3 · Your API keys");
        expect(t).toContain("Account & Settings › API Keys");
        expect(t).not.toContain("Tell Razorpay where to send payment updates");
        expect(() => byLabel("Provider")).toThrow();
        expect(() => byLabel("Webhook signing secret")).toThrow();
    });

    it("says what is missing instead of going on", async () => {
        open("RAZORPAY");
        await press();
        expect(checkPaymentKeys).not.toHaveBeenCalled();
        expect(text()).toContain(
            "Enter the key ID and the key secret to go on.",
        );
        expect(text()).toContain("Step 1 of 3");
    });

    it("shows the key secret when asked, to check what was pasted", () => {
        open("RAZORPAY");
        typeInto(byLabel("Key secret"), "super-secret-value");
        expect(byLabel("Key secret").type).toBe("password");
        act(() => button(/Show key secret/).click());
        expect(byLabel("Key secret").tagName).toBe("TEXTAREA");
        expect(byLabel("Key secret").value).toBe("super-secret-value");
        act(() => button(/Hide key secret/).click());
        expect(byLabel("Key secret").type).toBe("password");
    });

    it("checks the keys with Razorpay before the webhook, and says a refusal under the secret", async () => {
        checkPaymentKeys.mockResolvedValue({
            ok: false,
            error: "Razorpay didn't accept these keys.",
            field: "keySecret",
        });
        open("RAZORPAY");
        await pastKeys();
        expect(checkPaymentKeys).toHaveBeenCalledWith({
            provider: "RAZORPAY",
            keyId: "rzp_live_AbC123",
            keySecret: "super-secret-value",
        });
        expect(text()).toContain("Step 1 of 3");
        expect(text()).toContain("Razorpay didn't accept these keys.");
        expect(showError).not.toHaveBeenCalled();
        expect(connectPaymentProvider).not.toHaveBeenCalled();
    });

    it("then shows the address in full, where it goes and the events to tick", async () => {
        open("RAZORPAY");
        await pastKeys();
        const t = text();
        expect(t).toContain("Step 2 of 3 · Payment updates");
        expect(t).toContain("Accounts & Settings › Webhooks › Add New Webhook");
        expect(address()).toBe(URL_RZP);
        expect(t).toContain("Tick these 5 events");
        for (const event of HOOKS[0].events) expect(t).toContain(event);
        expect(t).toContain("Autopay adds its own events");
        const link = dialog().querySelector('a[target="_blank"]');
        expect(link?.textContent).toContain("Open Razorpay");
        expect(link?.getAttribute("rel")).toBe("noopener noreferrer");
    });

    it("copies the address and all the events, one a line", async () => {
        open("RAZORPAY");
        await pastKeys();
        await press(() => button(/Copy webhook URL/));
        expect(writeText).toHaveBeenCalledWith(URL_RZP);
        // The button says it, where the eye already is: no toast.
        expect(button(/Copy webhook URL/).textContent).toBe("Copied");
        await press(() => button(/Copy all events/));
        expect(writeText).toHaveBeenCalledWith(HOOKS[0].events.join("\n"));
    });

    it("says test mode for a test key", async () => {
        open("RAZORPAY");
        await pastKeys("rzp_test_AbC123");
        expect(text()).toContain(
            "Test mode: use Razorpay's test dashboard for the webhook too.",
        );
    });

    it("says the address couldn't be loaded, or isn't set, rather than show none", async () => {
        open("RAZORPAY", { webhooks: null });
        await pastKeys();
        expect(text()).toContain("Couldn't load the webhook address.");
        act(() => root.unmount());
        root = createRoot(host);
        open("RAZORPAY", {
            webhooks: HOOKS.map((h) => ({ ...h, url: null })),
        });
        await pastKeys();
        expect(text()).toContain(
            "Saroh hasn't set the address Razorpay should send payment updates to yet",
        );
        expect(text()).not.toContain("api.saroh.in");
    });

    it("goes back with what was typed kept", async () => {
        open("RAZORPAY");
        await pastKeys();
        // One row on a phone too: Cancel quiet at the far side, Back, Continue.
        const row = button(/^ Back$/).parentElement;
        expect(row?.className).not.toContain("flex-col");
        expect(
            Array.from(row?.querySelectorAll("button") ?? []).map((b) =>
                b.textContent.trim(),
            ),
        ).toEqual(["Cancel", "Back", "Continue"]);
        act(() => button(/^ Back$/).click());
        expect(text()).toContain("Step 1 of 3");
        // Step 1 keeps the same row, with no Back: the foot keeps its shape.
        const first = button(/^ Continue$/).parentElement;
        expect(first?.className).not.toContain("flex-col");
        expect(
            Array.from(first?.querySelectorAll("button") ?? []).map((b) =>
                b.textContent.trim(),
            ),
        ).toEqual(["Cancel", "Continue"]);
        expect(byLabel("Key ID").value).toBe("rzp_live_AbC123");
        expect(byLabel("Key secret").value).toBe("super-secret-value");
    });

    it("connects nothing until the signing secret is there", async () => {
        open("RAZORPAY");
        await pastKeys();
        await press();
        expect(text()).toContain("Step 3 of 3 · Signing secret");
        expect(byLabel("Webhook signing secret").required).toBe(true);
        // Said once on screen, by the step's heading; the label is for screen readers.
        expect(
            dialog().querySelector(
                `label[for="${byLabel("Webhook signing secret").id}"]`,
            )?.className,
        ).toContain("sr-only");
        await press();
        expect(connectPaymentProvider).not.toHaveBeenCalled();
        expect(text()).toContain(
            "Enter the webhook signing secret to connect.",
        );
    });

    it("generates a secret, shows it in full, copies it, and connects with it", async () => {
        connectPaymentProvider.mockResolvedValue({ ok: true, data: {} });
        open("RAZORPAY");
        await pastKeys();
        await press();
        expect(button(/Copy webhook signing secret/).disabled).toBe(true);

        act(() => button(/Generate a webhook signing secret/).click());
        const field = byLabel("Webhook signing secret");
        expect(field.value).toMatch(/^[0-9a-f]{48}$/);
        // On as many lines as it needs, not clipped in one.
        expect(field.tagName).toBe("TEXTAREA");
        const secret = field.value;

        await press(() => button(/Copy webhook signing secret/));
        expect(writeText).toHaveBeenCalledWith(secret);

        await press();
        expect(connectPaymentProvider).toHaveBeenCalledWith({
            provider: "RAZORPAY",
            keyId: "rzp_live_AbC123",
            keySecret: "super-secret-value",
            webhookSecret: secret,
        });
    });

    it("says it is connected, and the page reads it only once the sheet closes", async () => {
        connectPaymentProvider.mockResolvedValue({ ok: true, data: {} });
        open("RAZORPAY");
        await pastKeys("rzp_test_AbC123");
        await press();
        typeInto(byLabel("Webhook signing secret"), "typed-secret");
        await press();
        const t = text();
        expect(t).toContain("Razorpay is connected");
        expect(t).toContain("Test mode: no real money moves.");
        expect(t).toContain(
            "Checkout at your locations now charges through Razorpay.",
        );
        expect(saved).not.toHaveBeenCalled();
        await press(() => button(/^ Done$/));
        expect(saved).toHaveBeenCalledWith({ shell: true });
        expect(document.querySelector('[role="dialog"]')).toBeNull();
    });

    it("sends them to Locations when another provider is connected too", async () => {
        connectPaymentProvider.mockResolvedValue({ ok: true, data: {} });
        open("CASHFREE", { connected: [LIVE_RZP] });
        typeInto(byLabel("Key ID"), "TEST1234app");
        typeInto(byLabel("Key secret"), "cfsk_secret");
        await press();
        await press();
        expect(text()).toContain("each location chooses which one");
        expect(
            dialog().querySelector('a[href="/commerce/locations"]'),
        ).not.toBeNull();
    });

    it("takes a refusal of the secret at the end back to nothing lost", async () => {
        connectPaymentProvider.mockResolvedValue({
            ok: false,
            error: "Razorpay didn't accept these keys.",
            field: "keySecret",
        });
        open("RAZORPAY");
        await pastKeys();
        await press();
        typeInto(byLabel("Webhook signing secret"), "typed-secret");
        await press();
        expect(text()).toContain("Step 1 of 3");
        expect(text()).toContain("Razorpay didn't accept these keys.");
        expect(byLabel("Key ID").value).toBe("rzp_live_AbC123");
    });
});

describe("changing a connected Razorpay's keys", () => {
    it("is one step, and keeps the webhook and its secret", async () => {
        connectPaymentProvider.mockResolvedValue({ ok: true, data: {} });
        open("RAZORPAY", { connected: [LIVE_RZP] });
        const t = text();
        expect(t).toContain("Change Razorpay keys");
        expect(t).not.toContain("Step 1 of");
        expect(t).toContain(
            "Razorpay's webhook address and its signing secret stay as they are.",
        );
        typeInto(byLabel("Key ID"), "rzp_live_New456");
        typeInto(byLabel("Key secret"), "new-secret-value");
        await press();
        // Saving checks them itself; no secret is sent, the API keeps it.
        expect(checkPaymentKeys).not.toHaveBeenCalled();
        expect(connectPaymentProvider).toHaveBeenCalledWith({
            provider: "RAZORPAY",
            keyId: "rzp_live_New456",
            keySecret: "new-secret-value",
        });
        expect(showSuccess).toHaveBeenCalledWith("Razorpay keys saved.");
        expect(saved).toHaveBeenCalledWith({ shell: true });
    });

    it("sets the webhook up again for keys of the other mode", async () => {
        open("RAZORPAY", { connected: [LIVE_RZP] });
        typeInto(byLabel("Key ID"), "rzp_test_New456");
        const t = text();
        expect(t).toContain(
            "These are test keys and the saved ones are live, so Razorpay's webhook is set up again in the next steps.",
        );
        expect(t).toContain("Step 1 of 3");
        typeInto(byLabel("Key secret"), "new-secret-value");
        await press();
        await press();
        expect(byLabel("Webhook signing secret").required).toBe(true);
    });

    it("tells a connection saved without the secret what it's missing, and asks for it", () => {
        open("RAZORPAY", {
            connected: [{ ...LIVE_RZP, webhookSecretMissing: true }],
        });
        const t = text();
        expect(t).toContain(
            "This connection was saved without its webhook signing secret",
        );
        expect(t).toContain("use Add webhook secret");
        expect(t).toContain("Step 1 of 3");
    });
});

describe("Cashfree setup", () => {
    it("is two steps: its keys, then its address, with no separate secret", async () => {
        connectPaymentProvider.mockResolvedValue({ ok: true, data: {} });
        open("CASHFREE");
        expect(text()).toContain("Step 1 of 2 · Your API keys");
        typeInto(byLabel("Key ID"), "TEST1234app");
        typeInto(byLabel("Key secret"), "cfsk_secret");
        await press();
        const t = text();
        expect(t).toContain("Step 2 of 2 · Payment updates");
        expect(address()).toBe(HOOKS[1].url);
        expect(t).toContain("no separate secret to add");
        // Cashfree has no autopay (#824).
        expect(t).not.toContain("Autopay");
        await press(() => button(/^ Connect Cashfree$/));
        expect(connectPaymentProvider).toHaveBeenCalledWith({
            provider: "CASHFREE",
            keyId: "TEST1234app",
            keySecret: "cfsk_secret",
        });
    });
});

describe("which provider the sheet is for when none is named", () => {
    it("India: Razorpay, never Stripe", () => {
        open(undefined);
        expect(text()).toContain("Connect Razorpay");
        expect(text()).not.toContain("Stripe");
    });

    it("Global: Stripe", () => {
        edition.name = "GLOBAL";
        open(undefined);
        expect(text()).toContain("Connect Stripe");
        expect(text()).not.toMatch(/Razorpay|Cashfree/);
    });
});

const URL_STRIPE = "https://api.saroh.in/public/webhooks/stripe/org_1";
const STRIPE_EVENTS = [
    "payment_intent.succeeded",
    "payment_intent.payment_failed",
    "refund.created",
    "refund.updated",
    "refund.failed",
    "checkout.session.completed",
    "checkout.session.async_payment_succeeded",
    "checkout.session.async_payment_failed",
    "checkout.session.expired",
];
const STRIPE_HOOKS: PaymentWebhookSetup[] = [
    {
        provider: "STRIPE",
        url: URL_STRIPE,
        events: STRIPE_EVENTS,
        secretRequired: true,
        lastReceivedAt: null,
    },
];

function openStripe(over: { connected?: ConnectedPaymentProvider[] } = {}) {
    edition.name = "GLOBAL";
    open("STRIPE", { webhooks: STRIPE_HOOKS, ...over });
}

/** Each field's message under it, by its label. */
function said(label: string): string | null {
    const field = byLabel(label);
    const ids = field.getAttribute("aria-describedby")?.split(" ") ?? [];
    return ids[0]
        ? (document.getElementById(ids[0])?.textContent ?? null)
        : null;
}

function typeStripeKeys(keys: Partial<Record<"pk" | "rk", string>> = {}) {
    typeInto(byLabel("Publishable key"), keys.pk ?? "pk_test_example");
    typeInto(byLabel("Restricted key"), keys.rk ?? "rk_test_example");
}

/** Stripe's keys, its address and its secret done: on Where customers pay. */
async function toStyle() {
    typeStripeKeys();
    await press();
    await press();
    typeInto(byLabel("Webhook signing secret"), "whsec_example");
    await press();
}

describe("Stripe setup (Global)", () => {
    it("is four steps, as they are taken in Stripe", async () => {
        openStripe();
        let t = text();
        expect(t).toContain("Step 1 of 4 · Your API keys");
        expect(t).toContain("Developers › API keys");
        expect(t).toContain(
            "create a restricted key with Checkout Sessions: Write, Customers: Write, Payment Intents: Write and Refunds: Write.",
        );
        expect(byLabel("Publishable key").type).toBe("text");
        expect(byLabel("Restricted key").type).toBe("password");
        expect(t).not.toContain("Key ID");

        typeStripeKeys();
        await press();
        expect(checkPaymentKeys).toHaveBeenCalledWith({
            provider: "STRIPE",
            keyId: "pk_test_example",
            keySecret: "rk_test_example",
            publicKey: "pk_test_example",
        });
        t = text();
        expect(t).toContain("Step 2 of 4 · Payment updates");
        expect(t).toContain("Developers › Webhooks › Add endpoint");
        expect(t).toContain("Choose API version 2026-10-28.endive");
        expect(address()).toBe(URL_STRIPE);
        expect(STRIPE_EVENTS).toHaveLength(9);
        for (const event of STRIPE_EVENTS) expect(t).toContain(event);
        expect(t).toContain("Test mode");
        expect(t).not.toContain("Autopay");

        await press();
        expect(text()).toContain("Step 3 of 4 · Signing secret");
        expect(byLabel("Webhook signing secret").type).toBe("password");
        // Stripe makes the secret: nothing to generate.
        expect(() => button(/Generate/)).toThrow();
    });

    it("says what each key should start with, as it is typed", () => {
        openStripe();
        typeInto(byLabel("Publishable key"), "nope");
        expect(said("Publishable key")).toContain("It starts pk_live_");
        typeInto(byLabel("Restricted key"), "nope");
        expect(said("Restricted key")).toContain("It starts rk_live_");
    });

    it("turns away a full secret key, and keys of two modes", async () => {
        openStripe();
        typeStripeKeys({ rk: "sk_test_example" });
        await press();
        expect(said("Restricted key")).toContain(
            "Use a restricted key, not your secret key.",
        );
        typeInto(byLabel("Restricted key"), "rk_live_example");
        await press();
        expect(said("Restricted key")).toContain(
            "Use two test keys or two live keys.",
        );
        expect(checkPaymentKeys).not.toHaveBeenCalled();
    });

    it("wants a signing secret that looks like one", async () => {
        openStripe();
        typeStripeKeys();
        await press();
        await press();
        await press();
        expect(said("Webhook signing secret")).toContain("It starts whsec_.");
        typeInto(byLabel("Webhook signing secret"), "nope");
        expect(said("Webhook signing secret")).toContain(
            "That isn't a webhook signing secret.",
        );
        expect(text()).toContain("Step 3 of 4");
    });

    const radio = (name: string): HTMLElement => byLabel(name);

    it("offers Stripe's page by default or our page, and connects with the choice and the three keys", async () => {
        connectPaymentProvider.mockResolvedValue({ ok: true, data: {} });
        openStripe();
        await toStyle();
        const t = text();
        expect(t).toContain("Step 4 of 4 · Where customers pay");
        expect(t).toContain(
            "Recommended. Stripe's checkout page handles each country's payment rules.",
        );
        expect(t).toContain("Stripe also emails its own receipt");
        expect(radio("Pay on Stripe's page").getAttribute("aria-checked")).toBe(
            "true",
        );
        act(() => radio("Pay on our page").click());
        expect(text()).toContain(
            "Customers pay by card in a window on your site.",
        );
        // Not connected yet: nothing saved until the keys are.
        expect(setStripeCheckoutStyle).not.toHaveBeenCalled();
        await press();
        expect(connectPaymentProvider).toHaveBeenCalledWith({
            provider: "STRIPE",
            keyId: "pk_test_example",
            keySecret: "rk_test_example",
            publicKey: "pk_test_example",
            webhookSecret: "whsec_example",
            checkoutStyle: "WINDOW",
        });
        expect(text()).toContain("Stripe is connected");
    });

    const CONNECTED_STRIPE: ConnectedPaymentProvider = {
        id: "mpp_1",
        provider: "STRIPE",
        status: "CONNECTED",
        publicKey: "pk_test_example",
        checkoutStyle: "WINDOW",
        updatedAt: "2026-11-08T00:00:00.000Z",
    };

    it("changes a connected Stripe's keys in one step, without its signing secret", async () => {
        connectPaymentProvider.mockResolvedValue({ ok: true, data: {} });
        openStripe({ connected: [CONNECTED_STRIPE] });
        expect(text()).toContain("Change Stripe keys");
        typeStripeKeys({ pk: "pk_test_other", rk: "rk_test_other" });
        await press();
        expect(connectPaymentProvider).toHaveBeenCalledWith({
            provider: "STRIPE",
            keyId: "pk_test_other",
            keySecret: "rk_test_other",
            publicKey: "pk_test_other",
            checkoutStyle: "WINDOW",
        });
    });

    it("saves a connected Stripe's choice at once, without the keys", async () => {
        setStripeCheckoutStyle.mockResolvedValue({ ok: true, data: {} });
        openStripe({ connected: [CONNECTED_STRIPE] });
        expect(radio("Pay on our page").getAttribute("aria-checked")).toBe(
            "true",
        );
        await press(() => radio("Pay on Stripe's page") as HTMLButtonElement);
        expect(setStripeCheckoutStyle).toHaveBeenCalledWith("HOSTED");
        expect(connectPaymentProvider).not.toHaveBeenCalled();
        expect(showSuccess).toHaveBeenCalledWith(
            "Customers now pay on Stripe's page.",
        );
    });

    it("puts the choice back when it can't be saved", async () => {
        setStripeCheckoutStyle.mockResolvedValue({
            ok: false,
            error: "Couldn't save where customers pay.",
        });
        openStripe({ connected: [CONNECTED_STRIPE] });
        await press(() => radio("Pay on Stripe's page") as HTMLButtonElement);
        expect(radio("Pay on our page").getAttribute("aria-checked")).toBe(
            "true",
        );
        expect(showSuccess).not.toHaveBeenCalled();
    });

    it.each([
        ["keySecret", "Restricted key", "Step 1 of 4"],
        ["publicKey", "Publishable key", "Step 1 of 4"],
        ["keyId", "Publishable key", "Step 1 of 4"],
        ["webhookSecret", "Webhook signing secret", "Step 3 of 4"],
    ])(
        "puts the API's refusal about %s under %s, on its step, and clears it when that key changes",
        async (field, label, where) => {
            const error =
                "This key can't make Checkout sessions or customers, or see payments and refunds.";
            connectPaymentProvider.mockResolvedValue({
                ok: false,
                error,
                field,
            });
            openStripe();
            await toStyle();
            await press();
            expect(text()).toContain(where);
            expect(said(label)).toBe(error);
            expect(showError).not.toHaveBeenCalled();
            const typed =
                label === "Restricted key"
                    ? "rk_test_other"
                    : label === "Publishable key"
                      ? "pk_test_other"
                      : "whsec_other";
            typeInto(byLabel(label), typed);
            expect(said(label)).not.toBe(error);
        },
    );

    it("says a refusal with no field as a toast", async () => {
        checkPaymentKeys.mockResolvedValue({
            ok: false,
            error: "We couldn't reach Stripe to check these keys. Try again in a minute.",
        });
        openStripe();
        typeStripeKeys();
        await press();
        expect(showError).toHaveBeenCalledWith(
            "We couldn't reach Stripe to check these keys. Try again in a minute.",
        );
        expect(text()).toContain("Step 1 of 4");
    });
});

describe("connecting an email service", () => {
    it("says how to get ready, and connects nothing without an address to send from", async () => {
        const { connectCommsProvider } =
            await import("@/lib/providers/actions");
        act(() => {
            root.render(
                <ProviderSetupSheet
                    kind="messaging"
                    label="Email service"
                    trigger="Connect"
                    urgent={false}
                    channel="EMAIL"
                    connected={[]}
                />,
            );
        });
        act(() => host.querySelector("button")?.click());
        expect(text()).toContain("Once it says the domain is verified");
        typeInto(byLabel("API key"), "re_not_a_real_key");
        await press(() => button(/^ Connect email$/));
        expect(text()).toContain("Fill in every key and Send from to connect.");
        expect(byLabel("Send from").getAttribute("aria-invalid")).toBe("true");
        expect(connectCommsProvider).not.toHaveBeenCalled();
    });
});
