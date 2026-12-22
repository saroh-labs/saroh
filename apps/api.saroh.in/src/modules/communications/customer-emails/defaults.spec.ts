// U7: Saroh's words for the editable invoice emails, as documents.
import {
    DEFAULT_BUSINESS_LOOK,
    parseBusinessDocument,
    renderBlocks,
} from "@saroh/email-blocks";

import { HOW_TO_PAY_SLOT, SECRET_LINK_SLOT } from "../transactional";
import type { EditableMessage } from "./defaults";
import {
    autopayCancelledDetails,
    autopaySetupDetails,
    defaultDocument,
    EDITABLE_MESSAGES,
    invoiceDetails,
    lockedProblem,
    receiptDetails,
    reviewDetails,
    sampleDetails,
} from "./defaults";

const brand = { kind: "business" as const, name: "Prana Yoga Studio" };
const render = (m: EditableMessage, details: Record<string, string>) =>
    renderBlocks({
        look: DEFAULT_BUSINESS_LOOK,
        brand,
        doc: defaultDocument(m),
        details,
    });

const vars = {
    business: "Prana Yoga Studio",
    firstName: "Meera",
    number: "INV-0042",
    total: "₹2,400.00",
    dueOn: "3 Jan 2027",
    overdue: false,
};

describe("the invoice defaults", () => {
    it.each(EDITABLE_MESSAGES)(
        "%s is a document a business may save, with its details",
        (m) => {
            expect(() =>
                parseBusinessDocument(defaultDocument(m)),
            ).not.toThrow();
            expect(lockedProblem(m, defaultDocument(m))).toBeNull();
            const used =
                JSON.stringify(defaultDocument(m)).match(/"detail":"(\w+)"/g) ??
                [];
            const offered = Object.keys(sampleDetails(m, "INR"));
            for (const u of used) expect(offered).toContain(u.slice(10, -1));
        },
    );

    it("says what today's invoice email says, with the link slot on the button", () => {
        const out = render(
            "INVOICE_SENT",
            invoiceDetails("INVOICE_SENT", vars),
        );
        expect(out.subject).toBe(
            "Invoice INV-0042 from Prana Yoga Studio: ₹2,400.00",
        );
        expect(out.html).toContain("Hi Meera,");
        expect(out.html).toContain(
            "Prana Yoga Studio has sent you invoice INV-0042 for ₹2,400.00.",
        );
        expect(out.html).toContain("You can pay it by UPI or card here:");
        expect(out.html).toContain(`href="${SECRET_LINK_SLOT}"`);
        expect(out.html).toContain("3 Jan 2027");
        expect(out.html).not.toContain(HOW_TO_PAY_SLOT);
    });

    it("keeps the how-to-pay slot and the view wording for a renewal paid offline", () => {
        const out = render(
            "INVOICE_SENT",
            invoiceDetails("INVOICE_SENT", {
                ...vars,
                firstName: null,
                payOnline: false,
                howToPay: true,
            }),
        );
        expect(out.html).toContain("Hi there,");
        expect(out.html).toContain("How to pay Prana Yoga Studio:");
        expect(out.html).toContain(HOW_TO_PAY_SLOT);
        expect(out.html).toContain("You can view it and download a copy here:");
    });

    it("words an overdue reminder as today's does", () => {
        const out = render(
            "INVOICE_REMINDER",
            invoiceDetails("INVOICE_REMINDER", { ...vars, overdue: true }),
        );
        expect(out.subject).toBe(
            "Reminder: invoice INV-0042 from Prana Yoga Studio was due 3 Jan 2027",
        );
        expect(out.html).toContain(
            "was due on 3 Jan 2027 and hasn&#39;t been paid yet.",
        );
        expect(out.html).toContain("If you&#39;ve already paid, thank you");
        const due = render(
            "INVOICE_REMINDER",
            invoiceDetails("INVOICE_REMINDER", { ...vars, dueOn: null }),
        );
        expect(due.subject).toBe(
            "Reminder: invoice INV-0042 from Prana Yoga Studio",
        );
        expect(due.html).toContain("is still to be paid.");
    });

    it("words a receipt as today's does, with no link", () => {
        const out = render(
            "INVOICE_PAYMENT_RECEIVED",
            receiptDetails({
                business: "Prana Yoga Studio",
                firstName: "Meera",
                number: "INV-0042",
                amount: "₹2,400.00",
                method: "by UPI",
                receivedOn: "12 Jan 2027",
                paidSoFar: "₹2,400.00",
                total: "₹2,400.00",
                leftToPay: "₹0",
                paidInFull: true,
            }),
        );
        expect(out.subject).toBe(
            "Receipt for ₹2,400.00 from Prana Yoga Studio",
        );
        expect(out.html).toContain(
            "Thank you. Prana Yoga Studio has received your payment of ₹2,400.00 by UPI on 12 Jan 2027, for invoice INV-0042.",
        );
        expect(out.html).toContain(
            "Invoice INV-0042 is now paid in full (₹2,400.00).",
        );
        expect(out.html).not.toContain("href=");
    });

    it("refuses a document that drops or replaces a locked block", () => {
        const doc = defaultDocument("INVOICE_SENT");
        expect(
            lockedProblem("INVOICE_SENT", {
                ...doc,
                blocks: doc.blocks.filter((b) => b.id !== "pay"),
            }),
        ).toMatch(/keep its invoice details/);
        expect(
            lockedProblem("INVOICE_SENT", {
                ...doc,
                blocks: doc.blocks.map((b) =>
                    b.id === "invoice"
                        ? { type: "divider" as const, id: "invoice" }
                        : b,
                ),
            }),
        ).not.toBeNull();
    });
});

describe("the autopay and review defaults", () => {
    const autopay = {
        business: "Prana Yoga Studio",
        firstName: "Meera",
        plan: "Monthly membership",
    };

    it("says what today's set-up email says, with the link slot on a locked button", () => {
        const out = render(
            "AUTOPAY_SET_UP_LINK",
            autopaySetupDetails({
                ...autopay,
                method: "UPI",
                limit: "₹3,800.00",
                check: "₹1.00",
                expiresOn: "6 Oct 2026",
            }),
        );
        expect(out.subject).toBe(
            "Turn on autopay for Monthly membership with Prana Yoga Studio",
        );
        expect(out.html).toContain("up to ₹3,800.00 a time");
        expect(out.html).toContain("needs a ₹1.00 check");
        expect(out.html).toContain(`href="${SECRET_LINK_SLOT}"`);
        expect(out.html).toContain("The link works until 6 Oct 2026.");
        const noCheck = render(
            "AUTOPAY_SET_UP_LINK",
            autopaySetupDetails({
                ...autopay,
                method: "UPI",
                limit: "₹3,800.00",
                check: null,
                expiresOn: "6 Oct 2026",
            }),
        );
        expect(noCheck.html).not.toContain("check");
    });

    it("says how the next renewal is paid once autopay is off", () => {
        const sent = render(
            "AUTOPAY_CANCELLED",
            autopayCancelledDetails({ ...autopay, invoiceSent: true }),
        );
        expect(sent.subject).toBe("Autopay for Monthly membership is off");
        expect(sent.html).toContain(
            "will email you an invoice with a link to pay",
        );
        const told = render(
            "AUTOPAY_CANCELLED",
            autopayCancelledDetails({ ...autopay, invoiceSent: false }),
        );
        expect(told.html).toContain("will tell you how to pay");
    });

    it("asks for a review with the link slot", () => {
        const out = render(
            "REVIEW_INVITATION",
            reviewDetails({ store: "Prana Yoga Studio", days: 30 }),
        );
        expect(out.subject).toBe("How was your order from Prana Yoga Studio?");
        expect(out.html).toContain("The link works for 30 days.");
        expect(out.html).toContain(`href="${SECRET_LINK_SLOT}"`);
    });
});
