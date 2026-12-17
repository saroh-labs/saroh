import { describe, expect, it } from "vitest";

import type { EmailRow } from "./queries";

import { emailsOn, reportsLine } from "./overview";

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
});
