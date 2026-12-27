import { BadRequestException } from "@nestjs/common";
import { createHmac } from "node:crypto";

import type { OrganizationContext } from "../../common/types/organization-context";
import { lookOf, parseLook, RECOMMENDED_LOOK } from "./check-in-look";
import { cappedRunAt } from "./check-in-notices";
import {
    applyChange,
    RECOMMENDED,
    tabletCode,
    tabletCodeGood,
    tabletKeyOf,
} from "./check-in-settings";
import { handMarkRefusal } from "./hand-mark";
import { inWindow, wayOf } from "./scan";
import { standingFrom } from "./standing";

const NOW = new Date("2026-12-21T01:30:00.000Z");

describe("check-in settings rules (DEC-313)", () => {
    it("refuses turning off the last way", () => {
        const one = { ...RECOMMENDED, byHand: false };
        expect(() => applyChange(one, { poster: false })).toThrow(
            "Keep at least one way on",
        );
    });

    it("scans only turns off staff by hand, and needs a scan way", () => {
        expect(applyChange(RECOMMENDED, { whoMarks: "SCAN" }).byHand).toBe(
            false,
        );
        const handOnly = { ...RECOMMENDED, poster: false };
        expect(() => applyChange(handOnly, { whoMarks: "SCAN" })).toThrow(
            "Turn on another way",
        );
    });

    it("staff by hand back on sets who marks back to all staff", () => {
        const scan = applyChange(RECOMMENDED, { whoMarks: "SCAN" });
        expect(applyChange(scan, { byHand: true }).whoMarks).toBe("STAFF");
    });

    it("keeps the class window in its bounds", () => {
        expect(() => applyChange(RECOMMENDED, { windowBefore: 10 })).toThrow(
            BadRequestException,
        );
        expect(applyChange(RECOMMENDED, { windowAfter: 30 }).windowAfter).toBe(
            30,
        );
    });
});

describe("what members see", () => {
    it("reads nothing as the recommended look", () => {
        expect(lookOf(null)).toEqual(RECOMMENDED_LOOK);
        expect(lookOf({ poster: { style: "neon" } }).poster.style).toBe(
            "brand",
        );
    });

    it("refuses an empty headline and an empty message that is on", () => {
        expect(() => parseLook({ poster: { headline: "  " } })).toThrow(
            "Add a headline",
        );
        expect(() =>
            parseLook({ scanPage: { messageOn: true, message: "" } }),
        ).toThrow("Write your message");
    });

    it("refuses words over the limit and keeps text plain", () => {
        expect(() =>
            parseLook({ poster: { headline: "x".repeat(41) } }),
        ).toThrow();
        expect(
            parseLook({ poster: { headline: "Scan\u0000 here\n" } }).poster
                .headline,
        ).toBe("Scan here");
    });
});

describe("where a member stands", () => {
    const sub = (status: string) => ({
        status,
        currentPeriodEnd: new Date("2027-01-04T00:00:00Z"),
        cancelledAt:
            status === "CANCELLED" ? new Date("2026-12-12T00:00:00Z") : null,
        pausedUntil:
            status === "PAUSED" ? new Date("2027-01-10T00:00:00Z") : null,
        plan: { name: "Monthly" },
    });
    it("a live membership, then a pack, then ended, then none", () => {
        expect(standingFrom([sub("ACTIVE")], [], NOW).kind).toBe("MEMBERSHIP");
        const pack = {
            credits: 3,
            expiresAt: new Date("2027-02-01T00:00:00Z"),
            pack: { name: "3 classes" },
            _count: { redemptions: 1 },
        };
        expect(standingFrom([], [pack], NOW)).toEqual({
            kind: "PACK",
            name: "3 classes",
            left: 2,
        });
        expect(standingFrom([sub("CANCELLED")], [], NOW)).toMatchObject({
            kind: "ENDED",
            endedOn: "2026-12-12T00:00:00.000Z",
        });
        expect(
            standingFrom([], [{ ...pack, _count: { redemptions: 3 } }], NOW)
                .kind,
        ).toBe("ENDED");
        expect(standingFrom([], [], NOW).kind).toBe("NONE");
        expect(standingFrom([sub("PAUSED")], [], NOW)).toEqual({
            kind: "PAUSED",
            name: "Monthly",
            until: "2027-01-10T00:00:00.000Z",
        });
    });
});

describe("the scan", () => {
    const at = (min: number) => ({
        startAt: new Date(NOW.getTime() + min * 60_000),
    });

    it("finds classes in the window, earliest first", () => {
        const rules = { windowBefore: 60, windowAfter: 15 };
        const found = inWindow([at(50), at(-10), at(70), at(-20)], NOW, rules);
        expect(found.map((b) => b.startAt.getTime())).toEqual([
            at(-10).startAt.getTime(),
            at(50).startAt.getTime(),
        ]);
    });

    it("takes the poster's key, or a fresh tablet code, with that way on", () => {
        const s = {
            poster: true,
            kiosk: false,
            posterKey: "key-1",
            organizationId: "org_1",
        };
        expect(wayOf(s, { k: "key-1" }, NOW.getTime())).toBe("QR");
        expect(wayOf(s, { k: "key-0" }, NOW.getTime())).toBe("old");
        expect(
            wayOf({ ...s, poster: false }, { k: "key-1" }, NOW.getTime()),
        ).toBe("off");
        const t = tabletCode("org_1", "key-1", NOW.getTime());
        expect(wayOf(s, { t }, NOW.getTime())).toBe("off");
        expect(wayOf({ ...s, kiosk: true }, { t }, NOW.getTime())).toBe(
            "KIOSK",
        );
    });

    it("a tablet code is good for ten minutes", () => {
        const t = tabletCode("org_1", "key-1", NOW.getTime());
        const good = (at: number) => tabletCodeGood("org_1", "key-1", t, at);
        expect(good(NOW.getTime() + 9 * 60_000)).toBe(true);
        expect(good(NOW.getTime() + 11 * 60_000)).toBe(false);
    });

    it("a tablet's key and codes are not made from the printed poster key alone (review M2)", () => {
        const at = NOW.getTime();
        const step = String(Math.floor(at / 60_000));
        const fromPoster = (what: string) =>
            createHmac("sha256", "key-1").update(what).digest("base64url");
        expect(tabletKeyOf("org_1", "key-1")).not.toBe(
            fromPoster("tablet").slice(0, 16),
        );
        expect(tabletCode("org_1", "key-1", at)).not.toBe(
            fromPoster(`t:${step}`).slice(0, 10),
        );
        // Another business with the same poster key gets other codes.
        expect(tabletCode("org_2", "key-1", at)).not.toBe(
            tabletCode("org_1", "key-1", at),
        );
        // A new poster key retires the old tablet link.
        expect(tabletKeyOf("org_1", "key-2")).not.toBe(
            tabletKeyOf("org_1", "key-1"),
        );
    });
});

describe("who may mark by hand", () => {
    const ctx = (role: "OWNER" | "MEMBER"): OrganizationContext => ({
        organizationId: "org_1",
        userId: "u_1",
        role,
    });
    it("follows the business's pick", () => {
        expect(handMarkRefusal(ctx("MEMBER"), null, "ATTENDED")).toBeNull();
        expect(
            handMarkRefusal(ctx("MEMBER"), { whoMarks: "STAFF" }, "ATTENDED"),
        ).toBeNull();
        expect(
            handMarkRefusal(ctx("MEMBER"), { whoMarks: "ADMINS" }, "ATTENDED"),
        ).toMatch("Only the owner");
        expect(
            handMarkRefusal(ctx("OWNER"), { whoMarks: "ADMINS" }, "ATTENDED"),
        ).toBeNull();
        expect(
            handMarkRefusal(ctx("OWNER"), { whoMarks: "SCAN" }, "ATTENDED"),
        ).toMatch("scan only");
        expect(
            handMarkRefusal(ctx("OWNER"), { whoMarks: "SCAN" }, "NO_SHOW"),
        ).toBeNull();
    });
});

describe("the evening email past the day's cap (security review)", () => {
    it("goes at 8 pm the business's time, tomorrow's once today's has passed", () => {
        const zone = "Asia/Kolkata";
        // 3 pm in Kolkata: today's 8 pm.
        expect(cappedRunAt(new Date("2026-12-23T09:30:00Z"), zone)).toEqual(
            new Date("2026-12-23T14:30:00Z"),
        );
        // 9 pm: never straight away, tomorrow's.
        expect(cappedRunAt(new Date("2026-12-23T15:30:00Z"), zone)).toEqual(
            new Date("2026-12-24T14:30:00Z"),
        );
    });
});
