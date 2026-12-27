import { describe, expect, it } from "vitest";

import type { BatchDetail } from "./types";
import {
    dayChangeWords,
    daysText,
    fillText,
    joinedNote,
    joinMail,
    lineText,
    minuteOf,
    planIncludes,
    takeOutWords,
    timeText,
} from "./words";

describe("batch words (DEC-315)", () => {
    it("says days as the boards do", () => {
        expect(daysText([1, 2, 3, 4, 5])).toBe("Mon to Fri");
        expect(daysText([5, 1, 3])).toBe("Mon, Wed and Fri");
        expect(daysText([2, 4])).toBe("Tue and Thu");
        expect(daysText([6, 0])).toBe("Sat and Sun");
        expect(daysText([3])).toBe("Wed");
    });

    it("says times and fill", () => {
        expect(timeText(390)).toBe("6:30 am");
        expect(timeText(780)).toBe("1:00 pm");
        expect(timeText(0)).toBe("12:00 am");
        expect(minuteOf("19:00")).toBe(1140);
        expect(
            fillText({ joined: 12, pending: 0, places: 12, waiting: 2 }),
        ).toBe("12 of 12 · 2 waiting");
        expect(
            fillText({ joined: 9, pending: 0, places: 12, waiting: 0 }),
        ).toBe("9 of 12 joined");
    });

    it("locks a plan that includes the class whole", () => {
        const plan = { everyClass: false, serviceIds: ["strength"] };
        expect(planIncludes(plan, "strength")).toBe(
            "Includes this whole class",
        );
        expect(planIncludes(plan, "hiit")).toBeNull();
        expect(planIncludes({ ...plan, everyClass: true }, "hiit")).toBe(
            "Includes every class",
        );
    });

    it("says what a changed day does to members, before saving", () => {
        expect(dayChangeWords([1, 3], [3, 1])).toEqual([]);
        const [gone, added] = dayChangeWords([1, 3], [3, 5]);
        expect(gone).toContain("Mon stops");
        expect(gone).toContain("already booked stay booked");
        expect(added).toBe(
            "Fri isn't booked for anyone who has already joined.",
        );
    });

    it("asks people to join at an address, or not at all", () => {
        const detail = (email: string | null, joinUrl: string | null) =>
            ({
                batch: { name: "Morning", days: [1], startMinute: 390 },
                singles: [{ email }],
                joinUrl,
            }) as BatchDetail;
        const url = "https://gym.example.com/classes?batch=b&join=1";
        expect(joinMail(detail("a@example.com", url))).toContain(
            encodeURIComponent(url),
        );
        expect(joinMail(detail(null, url))).toBeNull();
        expect(joinMail(detail("a@example.com", null))).toBeNull();
    });

    it("says what a place pays with, or why it books no class", () => {
        const j = {
            status: "ACTIVE" as const,
            days: [1],
            needsCredit: false,
            pays: "Unlimited",
        };
        expect(joinedNote(j)).toBe("Unlimited");
        expect(joinedNote({ ...j, needsCredit: true })).toBe(
            "Needs a membership or pack",
        );
        expect(joinedNote({ ...j, days: [] })).toBe("Their days no longer run");
        expect(joinedNote({ ...j, status: "PENDING" })).toBe("Waiting for you");
    });

    it("counts the line past anyone already emailed a place", () => {
        const w = (id: string, heldUntil: string | null) => ({
            id,
            heldUntil,
        });
        const line = [w("a", "2026-12-23T00:00:00Z"), w("b", null)];
        expect(lineText(line, "b")).toBe("1 in line");
    });

    it("says what taking someone out does, and where the place goes", () => {
        const none = takeOutWords(false);
        expect(none).toContain("this week stay booked");
        expect(none).toContain("goes back");
        expect(none).toContain("Their place opens up");
        expect(takeOutWords(true)).toContain("next person on the waitlist");
    });
});
