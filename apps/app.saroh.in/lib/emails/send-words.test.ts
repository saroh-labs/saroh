import { describe, expect, it } from "vitest";

import type { SendStatus } from "./queries";
import { isStuck, noSendsNote, sendWords, STUCK_AFTER_MS } from "./send-words";

const ALL: SendStatus[] = [
    "QUEUED",
    "SENT",
    "DELAYED",
    "DELIVERED",
    "BOUNCED",
    "COMPLAINED",
    "FAILED",
    "SUPPRESSED",
    "CANCELLED",
];

describe("sendWords", () => {
    it("says every state in plain words, never the API's code", () => {
        for (const s of ALL) {
            const w = sendWords(s);
            expect(w.label).not.toBe(s);
            expect(w.label).not.toMatch(/—/);
        }
        expect(sendWords("DELIVERED")).toEqual({
            label: "Delivered",
            variant: "success",
        });
        expect(sendWords("BOUNCED").variant).toBe("destructive");
        expect(sendWords("SUPPRESSED").label).toMatch(/^Not sent/);
    });

    it("reads a state it doesn't know as Sent", () => {
        expect(sendWords("UNKNOWN").label).toBe("Sent");
    });
});

describe("noSendsNote", () => {
    it("says why nothing goes: no service first, then the switch", () => {
        expect(noSendsNote(true, false)).toMatch(/no email service/);
        expect(noSendsNote(true, true)).toBe(
            "Not sent: this email is switched off.",
        );
        expect(noSendsNote(false, true)).toBeNull();
    });
});

describe("a send waiting to go", () => {
    const now = new Date("2026-12-18T12:00:00Z");
    const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

    it("reads as going out for its first hour", () => {
        expect(isStuck("QUEUED", ago(STUCK_AFTER_MS - 1000), now)).toBe(false);
        expect(sendWords("QUEUED", ago(5 * 60_000), now).label).toBe(
            "Going out",
        );
    });

    it("reads as not sent yet after an hour, never as sending", () => {
        expect(isStuck("QUEUED", ago(STUCK_AFTER_MS + 1000), now)).toBe(true);
        expect(sendWords("QUEUED", ago(2 * STUCK_AFTER_MS), now)).toEqual({
            label: "Not sent yet",
            variant: "warning",
        });
    });

    it("only ever a waiting one: an old delivered send stays delivered", () => {
        expect(isStuck("DELIVERED", ago(10 * STUCK_AFTER_MS), now)).toBe(false);
        expect(sendWords("SENT", ago(10 * STUCK_AFTER_MS), now).label).toBe(
            "Sent",
        );
    });
});
