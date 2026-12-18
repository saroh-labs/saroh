import { describe, expect, it } from "vitest";

import type { EmailRow } from "./queries";

import { emailsOn, firstRunSteps, reportsLine } from "./overview";

const row = (over: Partial<EmailRow>): EmailRow => ({
    key: "k",
    label: "An email",
    goesWhen: "When it happens.",
    switch: null,
    sentBy: "business",
    editable: true,
    wording: "saroh",
    lastEditedAt: null,
    lastEditedBy: null,
    ...over,
});

describe("Emails › Overview", () => {
    it("counts always-on and switched-on emails as on", () => {
        const groups = [
            {
                label: "G",
                rows: [
                    row({ key: "a" }),
                    row({
                        key: "b",
                        switch: { kind: "B", on: true, canChange: true },
                    }),
                    row({
                        key: "c",
                        switch: { kind: "C", on: false, canChange: true },
                    }),
                ],
            },
        ];
        expect(emailsOn({ groups })).toEqual({ on: 2, all: 3 });
    });

    it("says how to see deliveries, only when they can't show", () => {
        expect(reportsLine(false, null)).toBeNull();
        expect(reportsLine(true, null)).toMatch(/doesn't report back/);
        expect(reportsLine(true, { url: "https://x", on: false })).toMatch(
            /Add Resend's webhook/,
        );
        expect(reportsLine(true, { url: "https://x", on: true })).toBeNull();
    });

    it("says when reports are set up but none came back", () => {
        const counts = (sent: number, delivered: number) => ({
            sent,
            delivered,
            bounced: 0,
            failed: 0,
            notSent: 0,
        });
        const on = { url: "https://x", on: true };
        expect(reportsLine(true, on, counts(3, 0))).toMatch(
            /No delivery reports have come/,
        );
        expect(reportsLine(true, on, counts(3, 2))).toBeNull();
        expect(reportsLine(true, on, counts(0, 0))).toBeNull();
    });
});

describe("Emails › Overview's first-run steps", () => {
    const off = { provider: { connected: false, key: null } };
    const resend = { provider: { connected: true, key: "RESEND" } };

    it("starts with the email service and the Look, nothing done", () => {
        const rows = firstRunSteps(off, { reports: null });
        expect(rows.map((r) => [r.key, r.done])).toEqual([
            ["service", false],
            ["look", false],
        ]);
        expect(rows[0]?.action?.href).toBe("/emails/sender#email-service");
    });

    it("adds delivery reports with Resend, done once they come", () => {
        const rows = firstRunSteps(resend, {
            reports: { url: "https://api.example.com/r", on: true },
            lookPublished: true,
        });
        expect(rows.map((r) => [r.key, r.done])).toEqual([
            ["service", true],
            ["look", true],
            ["reports", true],
        ]);
    });
});
