import { describe, expect, it } from "vitest";

import { daysSince, issueWords } from "./health";

describe("WhatsApp health words (WA15)", () => {
    it("gives each issue one action, Meta's own for a card", () => {
        const payment = issueWords({ kind: "payment" }, "waba 1");
        expect(payment.action).toMatchObject({
            external: true,
            href: "https://business.facebook.com/wa/manage/home/?waba_id=waba%201",
        });
        const paused = issueWords(
            {
                kind: "template-paused",
                templateId: "t1",
                name: "New batch",
                until: null,
            },
            null,
        );
        expect(paused.title).toBe('WhatsApp paused your template "New batch"');
        expect(paused.action?.href).toBe("/messages/templates/t1");
        expect(
            issueWords(
                {
                    kind: "template-rejected",
                    templateId: "t2",
                    name: "Offer",
                    reason: "INVALID_FORMAT",
                },
                null,
            ).body,
        ).toContain("Invalid format");
        expect(
            issueWords({ kind: "limit-reached", limit: "TIER_1K" }, null).body,
        ).toContain("1,000 new people a day");
    });

    it("counts whole days since the Business app was opened", () => {
        const now = new Date("2026-12-18T12:00:00Z");
        expect(daysSince("2026-12-18T01:00:00Z", now)).toBe(0);
        expect(daysSince("2026-12-03T12:00:00Z", now)).toBe(15);
        expect(daysSince(null, now)).toBeNull();
        expect(daysSince("not a date", now)).toBeNull();
    });
});
