import { describe, expect, it } from "vitest";

import { previewWords, sendState, slashMatches, windowLeft } from "./inbox";

const now = new Date("2026-12-18T10:00:00Z");

describe("the inbox's words (WA2)", () => {
    it("counts the reply window down, and says nothing once it shut", () => {
        expect(windowLeft("2026-12-19T09:15:00Z", now)).toBe("23 h 15 m");
        expect(windowLeft("2026-12-18T10:20:30Z", now)).toBe("20 m");
        expect(windowLeft("2026-12-18T09:59:00Z", now)).toBeNull();
        expect(windowLeft(null, now)).toBeNull();
    });

    it("previews text, files, templates and the team's own replies", () => {
        expect(previewWords({ body: "Hi!", kind: "TEXT", mine: false })).toBe(
            "Hi!",
        );
        expect(previewWords({ body: null, kind: "IMAGE", mine: false })).toBe(
            "Photo",
        );
        expect(previewWords({ body: "Ok", kind: "TEXT", mine: true })).toBe(
            "You: Ok",
        );
        expect(
            previewWords({
                body: "Payment reminder",
                kind: "TEMPLATE",
                mine: true,
            }),
        ).toBe("Template · Payment reminder");
        expect(previewWords(null)).toBe("No messages yet");
    });

    it("says a refused send with Meta's code", () => {
        expect(sendState("FAILED", 131047)).toBe(
            "Not sent (WhatsApp error 131047)",
        );
        expect(sendState("QUEUED", null)).toBe("Sending");
    });

    it("lists quick replies for a slash and its first letters only", () => {
        const replies = [
            { id: "1", shortcut: "trial", body: "Free!", updatedAt: "" },
            { id: "2", shortcut: "timings", body: "7 to 9", updatedAt: "" },
        ];
        expect(slashMatches("/", replies)?.map((r) => r.id)).toEqual([
            "1",
            "2",
        ]);
        expect(slashMatches("/tr", replies)?.map((r) => r.id)).toEqual(["1"]);
        expect(slashMatches("/TR", replies)?.map((r) => r.id)).toEqual(["1"]);
        expect(slashMatches("hi /tr", replies)).toBeNull();
        expect(slashMatches("/tr now", replies)).toBeNull();
    });
});
