import { describe, expect, it } from "vitest";

import type { SendStatus } from "./queries";
import { noSendsNote, sendWords } from "./send-words";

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
