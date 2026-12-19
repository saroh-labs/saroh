// U7: the list of a business's customer emails, as Emails shows it.
import { NOTICE_KINDS } from "../notice-settings";
import { TRANSACTIONAL_TEMPLATES } from "../transactional";
import { EDITABLE_MESSAGES } from "./defaults";
import { EMAIL_GROUPS, emailRow } from "./kinds";

const rows = EMAIL_GROUPS.flatMap((g) => g.rows);

describe("the email kinds", () => {
    it("groups by what the customer is doing, in order", () => {
        expect(EMAIL_GROUPS.map((g) => g.label)).toEqual([
            "Signing in",
            "Bookings and classes",
            "Orders",
            "Invoices and payments",
            "Memberships",
            "Messages",
        ]);
    });

    it("gives every notice switch exactly one row", () => {
        for (const kind of NOTICE_KINDS) {
            expect(rows.filter((r) => r.switch === kind)).toHaveLength(1);
        }
    });

    it("lists every email Saroh sends a customer in some row", () => {
        const listed = new Set(
            rows.flatMap((r) => r.messages.map((m) => m.key)),
        );
        for (const t of TRANSACTIONAL_TEMPLATES) expect(listed).toContain(t);
        expect(listed).toContain("SIGN_IN_CODE");
    });

    it("has unique row keys", () => {
        const keys = rows.map((r) => r.key);
        expect(new Set(keys).size).toBe(keys.length);
    });

    it("lets only the invoice family and the sign-in code be edited, each with its details", () => {
        for (const r of rows) {
            for (const m of r.messages) {
                const editable = (
                    EDITABLE_MESSAGES as readonly string[]
                ).includes(m.key);
                expect(m.editable).toBe(editable);
                expect(m.details.length > 0).toBe(editable);
            }
        }
        expect(emailRow("INVOICE")?.messages.map((m) => m.key)).toEqual(
            expect.arrayContaining([
                "INVOICE_SENT",
                "INVOICE_REMINDER",
                "INVOICE_PAYMENT_RECEIVED",
            ]),
        );
    });

    it("keeps always-on rows without a switch", () => {
        for (const key of [
            "SIGN_IN_CODE",
            "BOOKING",
            "ORDER_STEPS",
            "INVOICE",
        ]) {
            expect(emailRow(key)?.switch).toBeNull();
        }
        expect(emailRow("BOOKING")?.module).toBe("APPOINTMENTS");
        expect(emailRow("COURSE")?.module).toBe("COURSES");
    });
});
