import type { TemplateInput } from "../templates/template-rules";
import type { DetailKey } from "./notice-details";
import { DETAILS } from "./notice-details";
import { CANT_REPLY, COMING_REPLY } from "./reminder-replies";

/**
 * Saroh's own WhatsApp templates for the gym rows (DEC-314, board
 * FD-VG4-B): one per row, Utility, English, blanks named after the
 * details they take (so they fill themselves), never first or last, and a
 * fixed STOP footer. Turning one on sends it to Meta; it goes once Meta
 * approves it.
 */
export interface SuggestedTemplate {
    /** What the row calls it: "Class tomorrow". */
    name: string;
    body: string;
    /** Quick replies; none for a fee or a membership. */
    replies: string[];
}

const FOOTER = "Reply STOP to stop these messages";

export const SUGGESTED: Readonly<Record<string, SuggestedTemplate>> = {
    REMINDER_DAY_BEFORE: {
        name: "Class tomorrow",
        body: "Hi {{first_name}}, a reminder from {{business_name}}: your {{class_name}} is tomorrow, {{booking_time}}. If your plans change, you can move or cancel free until {{free_cancel_until}}. Reply below to let us know.",
        replies: [COMING_REPLY, CANT_REPLY],
    },
    REMINDER_SOON: {
        name: "Class in 2 hours",
        body: "Hi {{first_name}}, your {{class_name}} at {{business_name}} is at {{booking_time}}. Reply below if you can't make it.",
        replies: [COMING_REPLY, CANT_REPLY],
    },
    RENEWAL_INVOICE: {
        name: "Fee due",
        body: "Hi {{first_name}}, your membership with {{business_name}} renews on {{due_date}}. The amount is {{amount}}. You can see the invoice and pay at {{link}} when it suits you.",
        replies: [],
    },
    OVERDUE_REMINDERS: {
        name: "Fee overdue",
        body: "Hi {{first_name}}, invoice {{order_number}} from {{business_name}} for {{amount}} was due on {{due_date}} and is still open. You can see it and pay at {{link}}. If you have already paid, please ignore this.",
        replies: [],
    },
    MEMBERSHIP: {
        name: "Membership ending",
        body: "Hi {{first_name}}, a note from {{business_name}} about your membership: {{summary}} Reply here if you have a question.",
        replies: [],
    },
};

/** The builder's input for a row's template, its examples from the details. */
export function suggestedInput(rowKey: string): TemplateInput | null {
    const s = SUGGESTED[rowKey] as SuggestedTemplate | undefined;
    if (!s) return null;
    const names = [...s.body.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]);
    return {
        label: `saroh ${s.name}`,
        category: "UTILITY",
        language: "en",
        body: s.body,
        footer: FOOTER,
        examples: Object.fromEntries(
            names.map((n) => [n, DETAILS[n as DetailKey].example]),
        ),
        buttons: s.replies.map((text) => ({ type: "QUICK_REPLY", text })),
    };
}
