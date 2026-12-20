/**
 * The board actions (DEC-308): each card is read by its preview, which
 * calls only reads, and each run calls the app's own service. Over
 * stand-in services; the drafting and Confirm around them are
 * `ai/drafts/app-drafts.db.spec.ts`.
 */
const db = {
    service: { findFirst: jest.fn() },
    staffMember: { findFirst: jest.fn() },
    membership: { findFirst: jest.fn() },
    subscriptionPlan: { findMany: jest.fn() },
};
jest.mock("@saroh/database", () => ({
    ...jest.requireActual("@saroh/database"),
    prisma: db,
}));
const customerById = jest.fn();
jest.mock("../../public-api/v1-reads", () => ({
    customerById: (...a: unknown[]) => customerById(...a),
}));
jest.mock("../../invoices/pay-link-url", () => ({
    payLinkUrlFor: () => Promise.resolve("https://pay.example.com/l/abc"),
}));

import type { OrganizationContext } from "../../../common/types/organization-context";
import type { McpCall, McpTool } from "../tool-registry";
import { knowsDoneVerb } from "../tool-registry";
import type { ActionTools } from "./actions.tools";
import { actionTools, remindersOutcome } from "./actions.tools";

const future = new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString();
const bookingView = (over: Record<string, unknown> = {}) => ({
    id: "bk1",
    serviceId: "sv1",
    status: "confirmed",
    startAt: future,
    timezone: "Asia/Kolkata",
    booker: { name: "Rahul Verma", email: null, phone: null },
    outcome: null,
    ...over,
});

const deps = {
    bookingsV1: { get: jest.fn() },
    bookings: {
        cancelBooking: jest.fn(),
        recordOutcome: jest.fn(),
        payLink: jest.fn(),
        payLinkReady: jest.fn(),
    },
    reminders: { preview: jest.fn(), send: jest.fn() },
    staff: { addTimeOff: jest.fn() },
    members: { invite: jest.fn() },
    subscriptions: { subscribe: jest.fn() },
};
const tools = actionTools(deps as unknown as ActionTools);
const tool = (name: string) => tools.find((t) => t.name === name) as McpTool;
const call = {
    ctx: {
        organizationId: "org1",
        userId: "u1",
        role: "OWNER",
        actions: new Set(),
    } as unknown as OrganizationContext,
} as McpCall;
const preview = (name: string, input: Record<string, unknown>) =>
    tool(name).draft?.preview(input, call);

beforeEach(() => {
    jest.clearAllMocks();
    db.service.findFirst.mockResolvedValue({ name: "Cleaning" });
    deps.bookingsV1.get.mockResolvedValue(bookingView());
});

describe("the board actions", () => {
    it("are writes drafted from a preview, each with a verb its activity line knows", () => {
        expect(tools.map((t) => [t.name, t.capability])).toEqual([
            ["send_payment_reminders", "invoice:write"],
            ["cancel_booking", "booking:write"],
            ["mark_attendance", "booking:write"],
            ["make_pay_link", "booking:write"],
            ["add_time_off", "hours:write"],
            ["invite_team_member", "member:invite"],
            ["add_to_membership_plan", "subscription:write"],
        ]);
        for (const t of tools) {
            expect(t.hints.readOnlyHint).toBe(false);
            expect(t.draft).toBeDefined();
            expect(knowsDoneVerb(t.title)).toBe(true);
            expect(t.contract.input.safeParse({ surprise: 1 }).success).toBe(
                false,
            );
        }
        // The team invite reaches the AI apps too (DEC-308, amended 20 Dec).
        expect(tools.filter((t) => t.askAiOnly)).toEqual([]);
    });

    it("a write whose result carries a count, a link or a send's status words its card from it (M1/M2)", () => {
        for (const t of tools) {
            const shape = t.contract.output.shape as Record<
                string,
                { def?: { type?: string } }
            >;
            const tells = Object.entries(shape).some(
                ([key, v]) => v.def?.type === "number" || /url|email/.test(key),
            );
            if (tells)
                expect([t.name, !!t.draft?.outcome]).toEqual([t.name, true]);
        }
    });

    it("reminders: one row a bill, how each goes; none that can go is refused", async () => {
        deps.reminders.preview.mockResolvedValue({
            invoices: [
                {
                    invoiceId: "i1",
                    way: "EMAIL",
                    email: "asha@example.com",
                    name: "Asha Rao",
                    number: "INV-0142",
                    leftToPay: "3200.00",
                    currency: "INR",
                },
                {
                    invoiceId: "i2",
                    way: "WAIT",
                    name: "Sneha Iyer",
                    number: "INV-0128",
                    lastWords: "Reminded yesterday",
                },
            ],
            message: null,
        });
        const seen = await preview("send_payment_reminders", {
            invoice_ids: ["i1", "i2"],
        });
        expect(seen?.name).toBe("2 people");
        expect(seen?.fields.map((f) => f.new)).toEqual([
            "Email to asha@example.com",
            "Not sent: Reminded yesterday",
        ]);
        expect(seen?.fields[0].label).toMatch(/^Asha Rao · INV-0142 · /);
        expect(deps.reminders.send).not.toHaveBeenCalled();

        deps.reminders.preview.mockResolvedValue({
            invoices: [{ invoiceId: "i2", way: "WAIT" }],
            message: null,
        });
        await expect(
            preview("send_payment_reminders", { invoice_ids: ["i2"] }),
        ).rejects.toThrow(/None of these can be reminded/);
    });

    it("cancel: names the booking, and won't draft one already cancelled", async () => {
        const seen = await preview("cancel_booking", { booking_id: "bk1" });
        expect(seen).toMatchObject({ name: "Rahul Verma", targetId: "bk1" });
        expect(seen?.fields[1]).toMatchObject({
            old: "Booked",
            new: "Cancelled",
        });
        deps.bookingsV1.get.mockResolvedValue(
            bookingView({ status: "cancelled" }),
        );
        await expect(
            preview("cancel_booking", { booking_id: "bk1" }),
        ).rejects.toThrow(/already cancelled/);
        expect(deps.bookings.cancelBooking).not.toHaveBeenCalled();
    });

    it("came or no-show: a no-show before the start is refused on the card", async () => {
        await expect(
            preview("mark_attendance", {
                booking_id: "bk1",
                outcome: "no_show",
            }),
        ).rejects.toThrow();
        const past = new Date(Date.now() - 3600 * 1000).toISOString();
        deps.bookingsV1.get.mockResolvedValue(bookingView({ startAt: past }));
        const seen = await preview("mark_attendance", {
            booking_id: "bk1",
            outcome: "no_show",
        });
        expect(seen?.fields[1]).toMatchObject({ old: null, new: "No-show" });
        await tool("mark_attendance").run(
            { booking_id: "bk1", outcome: "came" },
            call,
        );
        expect(deps.bookings.recordOutcome).toHaveBeenCalledWith(
            call.ctx,
            "bk1",
            "ATTENDED",
        );
    });

    it("pay link: made only on run, and handed back to share", async () => {
        await preview("make_pay_link", { booking_id: "bk1" });
        expect(deps.bookings.payLinkReady).toHaveBeenCalledWith(
            call.ctx,
            "bk1",
        );
        expect(deps.bookings.payLink).not.toHaveBeenCalled();
        deps.bookings.payLink.mockResolvedValue({ token: "t" });
        const done = await tool("make_pay_link").run(
            { booking_id: "bk1" },
            call,
        );
        expect(done.data).toEqual({
            booking_id: "bk1",
            pay_url: "https://pay.example.com/l/abc",
        });
        // The card keeps the link to copy and share (M2).
        expect(
            tool("make_pay_link").draft?.outcome?.(done.data, call).values,
        ).toEqual([
            {
                label: "Pay link",
                value: "https://pay.example.com/l/abc",
                kind: "link",
            },
        ]);
    });

    it("pay link: no provider is refused on the card, in Confirm's words", async () => {
        deps.bookings.payLinkReady.mockRejectedValue(
            new Error("Connect a payment provider to take payment online."),
        );
        await expect(
            preview("make_pay_link", { booking_id: "bk1" }),
        ).rejects.toThrow(/Connect a payment provider/);
    });

    it("reminders: the card says what Send did, never 'Sent' for nothing (M1)", () => {
        expect(remindersOutcome({ sent: 3, not_sent: 2, waiting: 2 })).toEqual({
            words: "Sent 3 reminders by email. 2 were reminded lately, so they wait.",
            sent: 3,
            skipped: 2,
        });
        expect(
            remindersOutcome({ sent: 0, not_sent: 2, waiting: 1 }).words,
        ).toBe(
            "Sent 0 reminders by email. 1 was reminded lately, so it waits. 1 couldn't be reminded by email: see it in Invoices.",
        );
    });

    it("reminders: a Global business is never told about WhatsApp", async () => {
        deps.reminders.preview.mockResolvedValue({
            invoices: [
                { invoiceId: "i1", way: "EMAIL", email: "a@example.com" },
                { invoiceId: "i2", way: "WHATSAPP", phone: "+15555550100" },
            ],
            message: null,
        });
        const global = {
            ...call,
            ctx: { ...call.ctx, edition: "GLOBAL" },
        } as McpCall;
        const seen = await tool("send_payment_reminders").draft?.preview(
            { invoice_ids: ["i1", "i2"] },
            global,
        );
        expect(JSON.stringify(seen)).not.toMatch(/whatsapp/i);
        const india = await preview("send_payment_reminders", {
            invoice_ids: ["i1", "i2"],
        });
        expect(india?.fields[1].new).toMatch(/WhatsApp/);
        deps.reminders.send.mockResolvedValue({
            invoices: [
                { invoiceId: "i2", way: "WHATSAPP", outcome: "NOT_SENT" },
            ],
        });
        const sent = await tool("send_payment_reminders").run(
            { invoice_ids: ["i2"] },
            global,
        );
        expect(sent.text).not.toMatch(/whatsapp/i);
    });

    it("time off: someone on the team, the days in order", async () => {
        db.staffMember.findFirst.mockResolvedValue({ name: "Dr. Rao" });
        const seen = await preview("add_time_off", {
            staff_id: "st1",
            from_date: "2026-12-26",
            to_date: "2026-12-27",
        });
        expect(seen?.fields[0].new).toBe("2026-12-26 to 2026-12-27, all day");
        await expect(
            preview("add_time_off", {
                staff_id: "st1",
                from_date: "2026-12-27",
                to_date: "2026-12-26",
            }),
        ).rejects.toThrow(/before the first/);
        db.staffMember.findFirst.mockResolvedValue(null);
        await expect(
            preview("add_time_off", {
                staff_id: "nope",
                from_date: "2026-12-26",
            }),
        ).rejects.toThrow(/no one on the team/);
    });

    it("invite: as a Member, never someone already on the team", async () => {
        db.membership.findFirst.mockResolvedValue(null);
        const seen = await preview("invite_team_member", {
            email: "priya@example.com",
        });
        expect(seen?.fields.map((f) => f.new)).toEqual([
            "priya@example.com",
            "Member",
        ]);
        deps.members.invite.mockResolvedValue({ emailed: false });
        const done = await tool("invite_team_member").run(
            { email: "priya@example.com" },
            call,
        );
        expect(deps.members.invite).toHaveBeenCalledWith(call.ctx, {
            email: "priya@example.com",
            role: "MEMBER",
        });
        // Whether the email went is said, not assumed.
        expect(done.data).toEqual({ done: "invited", email: "not_sent" });
        expect(
            tool("invite_team_member").draft?.outcome?.(done.data, call).words,
        ).toMatch(/didn't go/);
        db.membership.findFirst.mockResolvedValue({ id: "m1" });
        await expect(
            preview("invite_team_member", { email: "priya@example.com" }),
        ).rejects.toThrow(/already on the team/);
    });

    it.each(["MEMBER", "REVIEWER"])(
        "invite: %s can't draft one, whatever a custom role grants",
        async (role) => {
            db.membership.findFirst.mockResolvedValue(null);
            await expect(
                tool("invite_team_member").draft?.preview(
                    { email: "priya@example.com" },
                    { ...call, ctx: { ...call.ctx, role } } as McpCall,
                ),
            ).rejects.toThrow(/for the Owner or an Admin/);
        },
    );

    it.each(["MEMBER", "REVIEWER"])(
        "invite: Confirm by someone now a %s runs nothing",
        async (role) => {
            await expect(
                tool("invite_team_member").run({ email: "priya@example.com" }, {
                    ...call,
                    ctx: { ...call.ctx, role },
                } as McpCall),
            ).rejects.toThrow(/for the Owner or an Admin/);
            expect(deps.members.invite).not.toHaveBeenCalled();
        },
    );

    it("membership: the plan by its exact name, else the plans to choose from", async () => {
        customerById.mockResolvedValue({
            id: "c1",
            email: "neha@example.com",
            firstName: "Neha",
            lastName: "Kapoor",
        });
        db.subscriptionPlan.findMany.mockResolvedValue([
            {
                id: "p1",
                name: "Monthly care",
                price: "1500.00",
                currency: "INR",
                interval: "MONTH",
            },
        ]);
        const seen = await preview("add_to_membership_plan", {
            customer_id: "c1",
            plan: "monthly care",
        });
        expect(seen?.name).toBe("Neha Kapoor");
        expect(String(seen?.fields[0].new)).toMatch(
            /^Monthly care, .* a month$/,
        );
        await expect(
            preview("add_to_membership_plan", {
                customer_id: "c1",
                plan: "Yearly",
            }),
        ).rejects.toThrow(/no membership plan by that name/);
        expect(deps.subscriptions.subscribe).not.toHaveBeenCalled();
    });
});
