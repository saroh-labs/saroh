import { z } from "zod";

import { toolId } from "./catalogue";

/**
 * The board actions (DEC-308), for Ask AI and the AI apps alike: each is
 * drafted as a card from what it would do, read without writing, and done
 * only on the person's Confirm. Outputs carry Saroh's words and ids only.
 */

const ymd = z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "a date as YYYY-MM-DD")
    .describe("A day as YYYY-MM-DD, in the business's time zone.");

/**
 * How the customer hears of it: by email, in their account on the site,
 * only once they sign in there, or not from Saroh. unknown: Saroh couldn't
 * read which.
 */
const customerTold = z.enum(["email", "account", "sign_in", "no", "unknown"]);
export type CustomerTold = z.infer<typeof customerTold>;

/** Remind about unpaid bills (Top 1): the email ones go; the rest are said. */
export const sendPaymentRemindersTool = {
    input: z
        .object({
            invoice_ids: z
                .array(toolId)
                .min(1)
                .max(100)
                .describe(
                    "The invoices to remind about, from list_unpaid_bills.",
                ),
        })
        .strict(),
    output: z.object({
        sent: z.number(),
        not_sent: z.number(),
        /** Of not_sent: reminded lately, so they wait (one a day). */
        waiting: z.number(),
    }),
};

/** Cancel a booking (Top 2), the app's way: its refund and notice rules. */
export const cancelBookingTool = {
    input: z.object({ booking_id: toolId }).strict(),
    output: z.object({
        booking_id: z.string(),
        status: z.string(),
        customer_told: customerTold,
        /** What a payment for it did; none: nothing was paid online. */
        money: z.enum([
            "refunded",
            "refund_confirming",
            "refund_refused",
            "kept",
            "on_order",
            "none",
        ]),
    }),
};

/** Came or no-show (Top 3). */
export const markAttendanceTool = {
    input: z
        .object({
            booking_id: toolId,
            outcome: z
                .enum(["came", "no_show"])
                .describe("came: they came; no_show: they didn't turn up."),
        })
        .strict(),
    output: z.object({ booking_id: z.string(), outcome: z.string() }),
};

/** A pay link for a booking (Top 4): its invoice issued, the link to share. */
export const makePayLinkTool = {
    input: z.object({ booking_id: toolId }).strict(),
    output: z.object({ booking_id: z.string(), pay_url: z.string() }),
};

/** Whole days off for someone on the team (Top 6). */
export const addTimeOffTool = {
    input: z
        .object({
            staff_id: toolId.describe("Who, from list_staff."),
            from_date: ymd,
            to_date: ymd
                .optional()
                .describe("The last day off; left out, one day."),
            reason: z.string().max(200).optional(),
        })
        .strict(),
    output: z.object({ staff_id: z.string(), bookings_in_the_way: z.number() }),
};

/** Invite someone to the team (Add members, DEC-308), as a Member. */
export const inviteTeamMemberTool = {
    input: z
        .object({
            email: z.email().max(254),
        })
        .strict(),
    output: z.object({
        done: z.string(),
        /** Whether the invitation's email left: sent, or not_sent (send it again from Team). */
        email: z.enum(["sent", "not_sent"]),
    }),
};

/** Add a customer to a membership plan (Add members, DEC-308). */
export const addToMembershipPlanTool = {
    input: z
        .object({
            customer_id: toolId.describe("From list_customers."),
            plan: z
                .string()
                .min(1)
                .max(120)
                .describe("The membership plan: its exact name, or its id."),
            start_date: ymd.optional().describe("Left out, today."),
        })
        .strict(),
    output: z.object({
        subscription_id: z.string(),
        /** now: issued; on_start: when the membership starts. */
        first_invoice: z.enum(["now", "on_start"]),
        customer_told: customerTold,
    }),
};
