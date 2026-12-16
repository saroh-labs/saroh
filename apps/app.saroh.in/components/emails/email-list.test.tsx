// @vitest-environment jsdom
/**
 * Emails › Emails to customers (list E, DEC-303), drawn in jsdom as the
 * check before a browser: a card per group on the desk with the table's
 * columns, "Always on" where an email can't be off, Edited and who, "Sent
 * by Saroh" under sign-in codes, details as chips, and the count. Someone
 * who can't change emails sees every switch fixed, and why.
 */
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { EmailList } from "@/lib/emails/queries";
import { renderWithQuery } from "@/lib/query/test-utils";

import { EmailListView } from "./email-list";

vi.mock("@/lib/communications/customer-emails-actions", () => ({
    setCustomerEmail: vi.fn(() => Promise.resolve({ ok: true, data: {} })),
}));
vi.mock("@/lib/emails/actions", () => ({
    sendEmailTest: vi.fn(),
    resetEmail: vi.fn(),
}));
vi.mock("@saroh/ui/toast", () => ({
    showError: vi.fn(),
    showSuccess: vi.fn(),
}));

const LIST: EmailList = {
    canChange: true,
    provider: { connected: true, name: "Resend" },
    groups: [
        {
            label: "Signing in",
            rows: [
                {
                    key: "sign-in-code",
                    label: "Sign-in codes",
                    goesWhen: "When a customer signs in to your website.",
                    subject: "Your sign-in code for {Business name}",
                    switch: null,
                    sentBy: "saroh",
                    editable: false,
                    wording: "saroh",
                    lastEditedAt: null,
                    lastEditedBy: null,
                },
            ],
        },
        {
            label: "Invoices and payments",
            rows: [
                {
                    key: "invoice",
                    label: "Invoices and receipts",
                    goesWhen: "When you send an invoice, and when it's paid.",
                    subject: "Invoice {Invoice number} from {Business name}",
                    switch: null,
                    sentBy: "business",
                    editable: true,
                    wording: "edited",
                    lastEditedAt: "2026-12-14T10:00:00.000Z",
                    lastEditedBy: "Akash",
                },
                {
                    key: "overdue",
                    label: "Overdue reminders",
                    goesWhen: "3 days after the due date, then weekly.",
                    switch: { kind: "OVERDUE", on: false, canChange: true },
                    sentBy: "business",
                    editable: true,
                    wording: "saroh",
                    lastEditedAt: null,
                    lastEditedBy: null,
                },
            ],
        },
    ],
};

let unmount: (() => void) | undefined;
afterEach(() => unmount?.());

const draw = (list: EmailList) => {
    const r = renderWithQuery(<EmailListView list={list} />);
    unmount = r.unmount;
    return r.host;
};

describe("the email list", () => {
    it("draws each group as a card with its rows and columns", () => {
        const host = draw(LIST);
        const groups = host.querySelectorAll("section[aria-label]");
        // A card per group on the desk, and a list per group on a phone.
        expect(
            Array.from(groups).map((g) => g.getAttribute("aria-label")),
        ).toEqual([
            "Signing in",
            "Invoices and payments",
            "Signing in",
            "Invoices and payments",
        ]);
        const invoice = host.querySelector('[data-email-row="invoice"]');
        expect(invoice?.textContent).toContain("Always on");
        expect(invoice?.textContent).toContain("Edited");
        expect(invoice?.textContent).toContain("Akash");
        const chips = invoice?.querySelectorAll(".bg-warning-subtle");
        expect(Array.from(chips ?? []).map((c) => c.textContent)).toEqual([
            "Invoice number",
            "Business name",
        ]);
        const codes = host.querySelector('[data-email-row="sign-in-code"]');
        expect(codes?.textContent).toContain("Sent by Saroh");
        expect(codes?.textContent).toContain("Never");
        expect(host.textContent).toContain("3 emails · 0 of 1 optional on");
    });

    it("an optional email has a switch; Collapse all closes every group", () => {
        const host = draw(LIST);
        const row = host.querySelector('[data-email-row="overdue"]');
        const sw = row?.querySelector('[role="switch"]');
        expect(sw?.getAttribute("aria-checked")).toBe("false");
        expect(sw?.hasAttribute("disabled")).toBe(false);
        const collapse = Array.from(host.querySelectorAll("button")).find(
            (b) => b.textContent === "Collapse all",
        );
        act(() => collapse?.click());
        expect(host.querySelector("[data-email-row]")).toBeNull();
        expect(collapse?.textContent).toBe("Expand all");
    });

    it("someone who can't change emails sees the switches fixed, and why", () => {
        const host = draw({ ...LIST, canChange: false });
        const sw = host.querySelector(
            '[data-email-row="overdue"] [role="switch"]',
        );
        expect(sw?.hasAttribute("disabled")).toBe(true);
        expect(host.textContent).toContain("Settings › Team");
    });
});
