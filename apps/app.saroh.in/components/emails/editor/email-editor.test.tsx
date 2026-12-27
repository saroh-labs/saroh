// @vitest-environment jsdom
import { DEFAULT_BUSINESS_LOOK } from "@saroh/email-blocks";
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { EmailMessageView, EmailView } from "@/lib/email-editor/types";

import { EmailEditor, LOOK_ONLY, VIEW_ONLY } from "./email-editor";
import { publishLabel } from "./email-top-bar";
import { publishCount } from "./use-email-editor";

// The Connect sheet and the test dialog have their own reads.
vi.mock("@/components/emails/emails-header", () => ({
    ConnectEmailService: () => null,
}));
vi.mock("@/components/emails/send-test-dialog", () => ({
    SendTestDialog: () => null,
}));
vi.mock("@/lib/email-editor/actions", () => ({
    saveEmailDraft: vi.fn(),
    publishEmail: vi.fn(),
    publishLook: vi.fn(),
    saveLookDraft: vi.fn(),
    sendEmailTest: vi.fn(),
}));

const INVOICE: EmailMessageView = {
    key: "INVOICE_SENT",
    label: "Invoice sent",
    editable: true,
    details: [{ key: "firstName", label: "First name", sample: "Meera" }],
    default: {
        subject: [{ text: "Invoice" }],
        blocks: [
            {
                type: "text",
                id: "intro",
                paragraphs: [[{ text: "Hi " }, { detail: "firstName" }]],
            },
            {
                type: "button",
                id: "pay",
                locked: true,
                label: "Open invoice",
                href: { detail: "firstName" },
            },
        ],
    },
    draft: null,
    published: null,
    revision: 0,
};

const LOOK = {
    brand: { kind: "business" as const, name: "Prana Yoga Studio" },
    default: DEFAULT_BUSINESS_LOOK,
    draft: null,
    published: null,
    revision: 0,
};

function viewOf(...messages: EmailMessageView[]): EmailView {
    return {
        key: "ROW",
        label: "Bookings",
        messages,
        look: LOOK,
        canChange: true,
    };
}

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
});
afterEach(() => {
    act(() => root.unmount());
    host.remove();
});

function draw(view: EmailView) {
    act(() =>
        root.render(
            <EmailEditor
                orgId="org_1"
                initial={view}
                initialMessage={view.messages[0].key}
                from="Prana Yoga Studio"
            />,
        ),
    );
}

const buttons = () =>
    Array.from(host.querySelectorAll("button")).map((b) =>
        b.textContent.trim(),
    );

describe("the email editor", () => {
    it("opens a look-only message read-only, with one quiet note and Look still there", () => {
        draw(
            viewOf({
                key: "BOOKING_CONFIRMED",
                label: "Booking confirmed",
                editable: false,
                details: [],
                default: null,
                draft: null,
                published: null,
                revision: 0,
            }),
        );
        expect(host.textContent).toContain(LOOK_ONLY);
        expect(host.querySelectorAll("[data-look-only]")).toHaveLength(1);
        expect(buttons()).not.toContain("Add block");
        expect(buttons()).not.toContain("Send test");
        expect(buttons()).toContain("Lookevery email");
        expect(buttons()).toContain("Footerevery email");
        // The envelope's lines can't be picked either.
        expect(buttons().some((b) => b.startsWith("Subject"))).toBe(false);
    });

    it("lists the blocks with a lock on locked ones, and offers Send test and Add block", () => {
        draw(viewOf(INVOICE));
        expect(host.textContent).not.toContain(LOOK_ONLY);
        expect(buttons()).toContain("Send test");
        expect(buttons()).toContain("Add block");
        expect(
            host.querySelector(
                'button[aria-label="Button · Open invoice, locked"]',
            ),
        ).not.toBeNull();
        // Nothing changed: Publish has no number.
        expect(buttons()).toContain("Publish");
    });
});

describe("someone without comms:manage", () => {
    it("opens the editor to look only: no Publish, no Send test, fields disabled, one quiet line", () => {
        draw({ ...viewOf(INVOICE), canChange: false });
        expect(host.textContent).toContain(VIEW_ONLY);
        expect(host.querySelectorAll("[data-view-only]")).toHaveLength(1);
        expect(host.querySelectorAll("[data-look-only]")).toHaveLength(0);
        expect(buttons().some((b) => b.startsWith("Publish"))).toBe(false);
        expect(buttons()).not.toContain("Send test");
        expect(buttons()).not.toContain("Add block");

        // Picking a block still shows it, with every field disabled.
        const intro = Array.from(host.querySelectorAll("button")).find((b) =>
            b.textContent.startsWith("Text"),
        );
        if (!intro) throw new Error("no text block in the rail");
        act(() => intro.click());
        const fieldsets = Array.from(
            host.querySelectorAll<HTMLFieldSetElement>("fieldset"),
        );
        expect(fieldsets.length).toBeGreaterThan(0);
        expect(fieldsets.every((f) => f.disabled)).toBe(true);
    });
});

describe("Publish · N", () => {
    it("counts the words against Saroh's when nothing is published, and the Look", () => {
        const view = viewOf(INVOICE);
        const doc = structuredClone(INVOICE.default);
        if (!doc) throw new Error("no default");
        doc.subject = [{ text: "Your invoice" }];
        const look = { ...DEFAULT_BUSINESS_LOOK, corners: "pill" as const };
        const n = publishCount(view, INVOICE, { doc, look });
        expect(n).toEqual({ doc: 1, look: 1 });
        expect(publishLabel(n.doc + n.look)).toBe("Publish · 2");
        expect(publishLabel(0)).toBe("Publish");
        // A look-only message counts only the Look.
        expect(
            publishCount(view, { ...INVOICE, editable: false }, { doc, look }),
        ).toEqual({ doc: 0, look: 1 });
    });
});
