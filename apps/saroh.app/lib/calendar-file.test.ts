import { describe, expect, it } from "vitest";

import { calendarFile, escapeText, foldLine } from "./calendar-file";

const EVENT = {
    uid: "bk_1@example.saroh.app",
    title: "Check-up, Kavi Dental",
    startAt: "2026-10-15T04:30:00.000Z",
    endAt: "2026-10-15T05:00:00.000Z",
    description: ["With Dr. Rao"],
    location: "12 MG Road, Bengaluru",
    url: "https://example.saroh.app/account/bookings/bk_1",
};
const NOW = new Date("2026-10-01T00:00:00.000Z");

describe("a booking's calendar file (U13)", () => {
    it("has the service, start, end, where and the booking's page", () => {
        const file = calendarFile(EVENT, NOW);
        const lines = file.replace(/\r\n /g, "").split("\r\n");
        expect(lines).toContain("SUMMARY:Check-up\\, Kavi Dental");
        expect(lines).toContain("DTSTART:20261015T043000Z");
        expect(lines).toContain("DTEND:20261015T050000Z");
        expect(lines).toContain("LOCATION:12 MG Road\\, Bengaluru");
        expect(lines).toContain("DESCRIPTION:With Dr. Rao");
        expect(lines).toContain("UID:bk_1@example.saroh.app");
        expect(lines).toContain("DTSTAMP:20261001T000000Z");
        expect(file.endsWith("END:VCALENDAR\r\n")).toBe(true);
    });

    it("escapes a name with a new line, ; or , so it starts no property or event", () => {
        const file = calendarFile(
            {
                ...EVENT,
                title: "Cut; colour, and\r\nEND:VEVENT\nBEGIN:VEVENT\\",
                location: null,
            },
            NOW,
        );
        expect(escapeText("a;b,c\\d\ne")).toBe("a\\;b\\,c\\\\d\\ne");
        const lines = file.replace(/\r\n /g, "").split("\r\n");
        expect(lines.filter((l) => l === "BEGIN:VEVENT")).toHaveLength(1);
        expect(lines.filter((l) => l === "END:VEVENT")).toHaveLength(1);
        expect(lines).toContain(
            "SUMMARY:Cut\\; colour\\, and\\nEND:VEVENT\\nBEGIN:VEVENT\\\\",
        );
        expect(file).not.toMatch(/LOCATION/);
    });

    it("folds lines at 75 octets, never inside a character", () => {
        const long = `SUMMARY:${"नमस्ते ".repeat(20)}`;
        const folded = foldLine(long);
        const parts = folded.split("\r\n");
        expect(parts.length).toBeGreaterThan(1);
        const size = (s: string) => new TextEncoder().encode(s).length;
        expect(size(parts[0])).toBeLessThanOrEqual(75);
        for (const part of parts.slice(1)) {
            expect(part.startsWith(" ")).toBe(true);
            expect(size(part)).toBeLessThanOrEqual(75);
        }
        expect(folded.replace(/\r\n /g, "")).toBe(long);
        expect(foldLine("SHORT:x")).toBe("SHORT:x");
    });
});
