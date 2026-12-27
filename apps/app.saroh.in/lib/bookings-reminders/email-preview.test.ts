import type { EmailDocument } from "@saroh/email-blocks";
import { DEFAULT_BUSINESS_LOOK } from "@saroh/email-blocks";
import { describe, expect, it } from "vitest";

import type { EmailDetail } from "@/lib/emails/queries";

import { reminderEmailPreview } from "./email-preview";
import type { ReminderSettingsView } from "./queries";

const DOC: EmailDocument = {
    subject: [{ text: "Tomorrow: " }, { detail: "service" }],
    blocks: [
        {
            type: "text",
            id: "p",
            paragraphs: [
                [
                    { text: "Your class" },
                    { detail: "withStaff" },
                    { text: " at " },
                    { detail: "address" },
                ],
            ],
        },
    ],
};

const DETAIL: EmailDetail = {
    key: "REMINDER_DAY_BEFORE",
    label: "Reminder a day before",
    look: {
        default: { ...DEFAULT_BUSINESS_LOOK, colour: "#1F4D3A" },
        draft: { ...DEFAULT_BUSINESS_LOOK, colour: "#FF0000" },
        published: null,
        revision: 0,
        brand: { kind: "business", name: "Iron Yard" },
    },
    messages: [
        {
            key: "BOOKING_REMINDER",
            label: "A day before",
            editable: true,
            details: [
                { key: "service", label: "Service", sample: "Morning class" },
                { key: "withStaff", label: "With", sample: " with Vikram" },
                { key: "address", label: "Address", sample: "1 Sample Road" },
            ],
            default: DOC,
            draft: null,
            published: null,
            revision: 0,
        },
    ],
};

function view(details?: Record<string, string>) {
    return {
        preview: {
            business: "Iron Yard",
            address: "Plot 18, Sector 44",
            coach: "Meera",
            details,
        },
    } as unknown as ReminderSettingsView;
}

describe("reminderEmailPreview (DEC-309)", () => {
    it("renders the real email in the business's look, with its coach and address", () => {
        const shown = reminderEmailPreview(
            DETAIL,
            view({ withStaff: " with Meera", address: "Plot 18, Sector 44" }),
        );
        expect(shown?.subject).toBe("Tomorrow: Morning class");
        expect(shown?.html).toContain("with Meera");
        expect(shown?.html).toContain("Plot 18, Sector 44");
        // What goes out, never an unpublished draft's colour.
        expect(shown?.html).not.toContain("#FF0000");
    });

    it("leaves out the coach and the address the business hides", () => {
        const html = reminderEmailPreview(
            DETAIL,
            view({ withStaff: "", address: "" }),
        )?.html;
        expect(html).not.toContain("Meera");
        expect(html).not.toContain("Vikram");
        expect(html).not.toContain("Plot 18");
    });

    it("draws Saroh's sample while the API sends no details", () => {
        expect(reminderEmailPreview(DETAIL, view())?.html).toContain("Vikram");
    });

    it("is null while the email can't be read", () => {
        expect(reminderEmailPreview(undefined, view())).toBeNull();
    });
});
