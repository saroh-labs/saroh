import { describe, expect, it } from "vitest";

import {
    addToMembershipPlanTool,
    confirmChangeTool,
    MCP_APP_MIME,
    MCP_CARDS_URI,
    mcpCardPayload,
    sendPaymentRemindersTool,
} from "./index";

const draft = {
    draftId: "d1",
    tool: "cancel_booking",
    kind: "booking",
    action: "edit",
    status: "drafted",
    targetId: "bk1",
    targetName: "Rahul Verma",
    fields: [
        { field: "status", label: "Status", old: "Booked", new: "Cancelled" },
    ],
    missing: [],
    refusal: null,
    note: null,
    expiresAt: "2026-12-20T18:29:59.999Z",
};

describe("MCP Apps cards (DEC-308)", () => {
    it("names one ui:// bundle of the MCP Apps type", () => {
        expect(MCP_CARDS_URI).toMatch(/^ui:\/\//);
        expect(MCP_APP_MIME).toBe("text/html;profile=mcp-app");
    });

    it("carries an answer card, a draft or Confirm's result, with the app's https origin", () => {
        const app = "https://app.saroh.in";
        for (const card of [
            {
                kind: "stat",
                data: { title: "Bookings", period: "This week", figure: "46" },
            },
            { kind: "draft", data: draft },
            {
                kind: "result",
                data: {
                    outcome: "done",
                    card: draft,
                    words: "Done.",
                    canUndo: false,
                    open: null,
                },
            },
        ]) {
            expect(
                mcpCardPayload.safeParse({
                    card,
                    appBase: app,
                    imageOrigins: ["https://media.saroh.in"],
                }).success,
            ).toBe(true);
        }
        const card = { kind: "draft", data: draft };
        expect(
            mcpCardPayload.safeParse({ card, appBase: "http://app.saroh.in" })
                .success,
        ).toBe(false);
        expect(
            mcpCardPayload.safeParse({
                card: { kind: "html", data: {} },
                appBase: app,
            }).success,
        ).toBe(false);
    });

    it("confirms by draft id only, strictly", () => {
        expect(
            confirmChangeTool.input.safeParse({ draft_id: "d1" }).success,
        ).toBe(true);
        expect(
            confirmChangeTool.input.safeParse({ draft_id: "d1", tool: "x" })
                .success,
        ).toBe(false);
        expect(confirmChangeTool.input.safeParse({}).success).toBe(false);
    });

    it("the board actions take strict input", () => {
        expect(
            sendPaymentRemindersTool.input.safeParse({ invoice_ids: [] })
                .success,
        ).toBe(false);
        expect(
            addToMembershipPlanTool.input.safeParse({
                customer_id: "c1",
                plan: "Monthly",
                start_date: "21 Dec",
            }).success,
        ).toBe(false);
    });
});
