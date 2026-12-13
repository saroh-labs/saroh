// @vitest-environment jsdom
/**
 * A payment provider's webhook on its own, opened from its row: the fix
 * for a connection saved without its signing secret, "Check the webhook"
 * beside "No payment updates received yet.", and Change webhook secret in
 * Details. The keys are never asked for.
 */
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ProviderRowsInput } from "@/lib/providers/rows";
import { buildProvidersView } from "@/lib/providers/rows";
import type {
    ConnectedPaymentProvider,
    PaymentWebhookSetup,
} from "@/lib/providers/service";

import { ProviderRowView } from "./provider-row";

const setWebhookSecret = vi.fn();
vi.mock("@/lib/providers/actions", () => ({
    setWebhookSecret: (...args: unknown[]) =>
        setWebhookSecret(...args) as unknown,
    connectPaymentProvider: vi.fn(),
    setStripeCheckoutStyle: vi.fn(),
    disconnectPaymentProvider: vi.fn(),
    connectCommsProvider: vi.fn(),
    disconnectCommsProvider: vi.fn(),
}));
vi.mock("@/lib/organizations/settings-actions", () => ({
    readBusinessDetails: vi.fn(),
    saveOrganizationSettings: vi.fn(),
}));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn() }),
}));
const showSuccess = vi.fn();
const showError = vi.fn();
vi.mock("@saroh/ui/toast", () => ({
    showSuccess: (...args: unknown[]) => showSuccess(...args) as unknown,
    showError: (...args: unknown[]) => showError(...args) as unknown,
}));

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
    (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    for (const fn of [setWebhookSecret, showSuccess, showError]) fn.mockClear();
});

afterEach(() => {
    act(() => root.unmount());
    host.remove();
    document.body.innerHTML = "";
});

const hook = (
    provider: PaymentWebhookSetup["provider"],
): PaymentWebhookSetup => ({
    provider,
    url: `https://api.saroh.in/public/webhooks/${provider.toLowerCase()}/org_1`,
    events: ["payment.captured", "payment.failed"],
    secretRequired: provider !== "CASHFREE",
    lastReceivedAt: null,
});

const HEALTH = [
    { key: "PAYMENTS", label: "Payments", state: "CONNECTED", detail: "" },
] as unknown as ProviderRowsInput["health"];

function row(payment: ConnectedPaymentProvider) {
    const webhooks = [hook(payment.provider)];
    const view = buildProvidersView({
        health: HEALTH,
        payments: [payment],
        messaging: [],
        domains: [],
        checkout: [],
        webhooks,
    });
    act(() => {
        root.render(
            <ProviderRowView
                entry={view.connected[0]}
                payments={[payment]}
                messaging={[]}
                webhooks={webhooks}
            />,
        );
    });
}

const connected = (
    provider: ConnectedPaymentProvider["provider"],
    webhookSecretMissing = false,
): ConnectedPaymentProvider => ({
    id: "mpp_1",
    provider,
    status: "CONNECTED",
    publicKey: provider === "STRIPE" ? "pk_live_A1" : "rzp_live_A1",
    webhookSecretMissing,
    updatedAt: "",
});

function press(name: RegExp, sheet?: ParentNode | null) {
    const within = sheet ?? document;
    const hit = Array.from(within.querySelectorAll("button")).find((b) =>
        name.test((b.getAttribute("aria-label") ?? "") + " " + b.textContent),
    );
    if (!hit) throw new Error(`No button ${name}`);
    return act(async () => {
        hit.click();
        await Promise.resolve();
    });
}
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const secretField = () => {
    const el = dialog()?.querySelector<HTMLInputElement>(
        'input[type="password"], input[aria-required]',
    );
    if (!el) throw new Error("No secret field");
    return el;
};
function type(value: string) {
    const el = secretField();
    act(() => {
        Object.getOwnPropertyDescriptor(
            HTMLInputElement.prototype,
            "value",
        )?.set?.call(el, value);
        el.dispatchEvent(new Event("input", { bubbles: true }));
    });
}

describe("a connection saved without its webhook secret", () => {
    it("fixes it in the webhook sheet, with the secret alone", async () => {
        setWebhookSecret.mockResolvedValue({ ok: true, data: {} });
        row(connected("RAZORPAY", true));

        await press(/^Add webhook secret Razorpay/);
        const t = dialog()?.textContent ?? "";
        expect(t).toContain("Razorpay webhook");
        // Not the keys' sheet.
        expect(t).not.toContain("Key secret");
        expect(t).toContain("Tick these 2 events");
        expect(t).not.toContain("A secret is already saved");

        // Nothing typed: said under the field, nothing sent.
        await press(/^ ?Add webhook secret$/, dialog());
        expect(setWebhookSecret).not.toHaveBeenCalled();
        expect(dialog()?.textContent).toContain(
            "Enter the webhook signing secret.",
        );

        type("  chosen-secret  ");
        await press(/^ ?Add webhook secret$/, dialog());
        expect(setWebhookSecret).toHaveBeenCalledWith(
            "RAZORPAY",
            "chosen-secret",
        );
        expect(showSuccess).toHaveBeenCalledWith(
            "Razorpay webhook secret saved.",
        );
        expect(dialog()).toBeNull();
    });
});

describe("a working connection", () => {
    it("opens the sheet from the no-updates line, and an empty Save keeps the saved secret", async () => {
        row(connected("RAZORPAY"));
        expect(host.textContent).toContain("No payment updates received yet.");

        await press(/Check the webhook in Razorpay/);
        expect(dialog()?.textContent).toContain(
            "A secret is already saved. Leave this empty to keep it.",
        );
        await press(/^ ?Save$/, dialog());
        expect(setWebhookSecret).not.toHaveBeenCalled();
        expect(dialog()).toBeNull();
    });

    it("offers Change webhook secret in Details, and says the API's refusal under the field", async () => {
        setWebhookSecret.mockResolvedValue({
            ok: false,
            error: "That isn't a Stripe signing secret.",
            field: "webhookSecret",
        });
        row(connected("STRIPE"));
        await press(/^ ?Details/);
        expect(host.textContent).toContain("Webhook address");
        await press(/^Change webhook secret Stripe/);
        // Stripe makes its own secret: nothing to generate.
        expect(dialog()?.textContent).not.toContain("Generate one");

        type("not-stripes");
        await press(/^ ?Save$/, dialog());
        expect(setWebhookSecret).not.toHaveBeenCalled();
        expect(dialog()?.textContent).toContain("It starts whsec_");

        type("whsec_example");
        await press(/^ ?Save$/, dialog());
        expect(setWebhookSecret).toHaveBeenCalledWith(
            "STRIPE",
            "whsec_example",
        );
        expect(dialog()?.textContent).toContain(
            "That isn't a Stripe signing secret.",
        );
        expect(showSuccess).not.toHaveBeenCalled();
    });

    it("Cashfree: the address and events only, no secret to add", async () => {
        row(connected("CASHFREE"));
        await press(/^ ?Details/);
        await press(/^Webhook details Cashfree/);
        const t = dialog()?.textContent ?? "";
        expect(t).toContain("Cashfree webhook");
        expect(t).toContain("no separate secret to add");
        expect(dialog()?.querySelector('input[type="password"]')).toBeNull();
    });
});
