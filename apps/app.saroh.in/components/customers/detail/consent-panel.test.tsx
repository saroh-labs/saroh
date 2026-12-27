import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { CustomerConsents } from "@/lib/customer-workspace/timeline";
import { ConsentPanel } from "./consent-panel";

let consents: CustomerConsents;

vi.mock("@/lib/customers/use-customers", () => ({
    useCustomerConsents: () => ({ data: consents }),
    useCustomerSave: () => ({ orgId: "org-1", saved: vi.fn() }),
}));
vi.mock("@/lib/customer-workspace/actions", () => ({
    setCustomerConsentAction: vi.fn(),
}));

const base: CustomerConsents = {
    phone: "+91 98765 00001",
    email: "asha@example.com",
    channels: {
        WHATSAPP: null,
        WHATSAPP_MARKETING: null,
        EMAIL: null,
        EMAIL_MARKETING: null,
    },
    emailStops: [],
    canChange: true,
};

const draw = (onAddPhone?: () => void, whatsAppOn = true) =>
    renderToStaticMarkup(
        <ConsentPanel
            contactId="c1"
            firstName="Asha"
            timeZone="Asia/Kolkata"
            now={new Date("2026-12-19T10:00:00Z")}
            onAddPhone={onAddPhone}
            whatsAppOn={whatsAppOn}
        />,
    );

describe("How <name> hears from you (WA14)", () => {
    it("shows the WhatsApp switches when they have a phone", () => {
        consents = base;
        const html = draw();
        expect(html).toContain("Booking and payment messages");
        expect(html).not.toContain("Add a phone number");
    });

    it("with no phone, one line and Add phone number instead of the switches", () => {
        consents = { ...base, phone: null };
        const html = draw(vi.fn());
        expect(html).not.toContain("Booking and payment messages");
        expect(html).toContain(
            "Add a phone number to message them on WhatsApp.",
        );
        expect(html).toContain("Add phone number</button>");
        // Email offers stay.
        expect(html).toContain("Email");
    });

    it("no action for a role that can't edit them", () => {
        consents = { ...base, phone: null };
        expect(draw()).not.toContain("Add phone number</button>");
    });

    it("says nothing about WhatsApp while Messages is off", () => {
        consents = base;
        expect(draw(undefined, false)).not.toContain("WhatsApp");
        consents = { ...base, phone: null };
        expect(draw(vi.fn(), false)).not.toMatch(/WhatsApp|phone number/);
    });

    it("keeps all emails apart from offers, and says what stops", () => {
        consents = base;
        const html = draw(undefined, false);
        expect(html).toContain("All emails from you");
        expect(html).toContain("Offers and news");
        // Nothing recorded: receipts and reminders do go to them.
        expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
        expect(html).toContain(
            "Off stops receipts, invoices, confirmations and reminders too.",
        );
        expect(html).toContain(">On<");
    });

    it("an API from before the split has the one switch for all emails", () => {
        const { EMAIL_MARKETING: _, ...channels } = base.channels;
        consents = { ...base, channels };
        const html = draw(undefined, false);
        expect(html).toContain("All emails from you");
        expect(html).not.toContain("Offers and news");
    });
});
