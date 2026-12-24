import { BadRequestException } from "@nestjs/common";
import type { CheckInSettings, Prisma } from "@saroh/database";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import { siteCodeSecret } from "../site-accounts/site-secrets";
import type { CheckInLook } from "./check-in-look";
import { lookOf } from "./check-in-look";

/*
 * A business's check-in settings (DEC-312, DEC-313). No row is the
 * Recommended setup, so a business that never opens the screen gets the
 * designs as drawn; the row is made on the first read that needs the
 * poster's key, or the first change.
 */

export const MARKS = ["HOUR", "VISITS", "ASK"] as const;
export const WHO_MARKS = ["STAFF", "ADMINS", "SCAN"] as const;
export const CREDITS = ["JOIN", "NEVER"] as const;
export const MEMBER_EMAIL = ["NONE", "WRONG", "EVERY"] as const;
export const OWNER_NOTICE = ["APP", "DAILY", "EACH"] as const;
export const ENDED = ["FLAG", "REFUSE"] as const;

export const WINDOW_BEFORE = { min: 15, max: 120 } as const;
export const WINDOW_AFTER = { min: 0, max: 30 } as const;

export interface CheckInRules {
    poster: boolean;
    ownCode: boolean;
    byHand: boolean;
    kiosk: boolean;
    marks: (typeof MARKS)[number];
    windowBefore: number;
    windowAfter: number;
    whoMarks: (typeof WHO_MARKS)[number];
    credits: (typeof CREDITS)[number];
    memberEmail: (typeof MEMBER_EMAIL)[number];
    ownerNotice: (typeof OWNER_NOTICE)[number];
    ended: (typeof ENDED)[number];
}

/** The boards' Recommended picks (VG2-Questions, FD-VG2-5-Settings). */
export const RECOMMENDED: CheckInRules = {
    poster: true,
    ownCode: false,
    byHand: true,
    kiosk: false,
    marks: "HOUR",
    windowBefore: 60,
    windowAfter: 15,
    whoMarks: "STAFF",
    credits: "JOIN",
    memberEmail: "NONE",
    ownerNotice: "APP",
    ended: "FLAG",
};

export interface CheckInSettingsValue extends CheckInRules {
    posterKey: string;
    look: CheckInLook;
}

type Db = Pick<Prisma.TransactionClient, "checkInSettings">;

export function pick<T extends readonly string[]>(
    list: T,
    v: string,
): T[number] {
    return (list as readonly string[]).includes(v) ? v : list[0];
}

export function settingsOf(row: CheckInSettings): CheckInSettingsValue {
    return {
        poster: row.poster,
        ownCode: row.ownCode,
        byHand: row.byHand,
        kiosk: row.kiosk,
        marks: pick(MARKS, row.marks),
        windowBefore: row.windowBefore,
        windowAfter: row.windowAfter,
        whoMarks: pick(WHO_MARKS, row.whoMarks),
        credits: pick(CREDITS, row.credits),
        memberEmail: pick(MEMBER_EMAIL, row.memberEmail),
        ownerNotice: pick(OWNER_NOTICE, row.ownerNotice),
        ended: pick(ENDED, row.ended),
        posterKey: row.posterKey,
        look: lookOf(row.look),
    };
}

export function newPosterKey(): string {
    return randomBytes(12).toString("base64url");
}

/** The rules only (no key): what every check-in decision reads. */
export async function loadRules(
    db: Db,
    organizationId: string,
): Promise<CheckInSettingsValue | null> {
    const row = await db.checkInSettings.findUnique({
        where: { organizationId },
    });
    return row ? settingsOf(row) : null;
}

/** The settings, making the row (and so the poster's key) if there is none. */
export async function ensureSettings(
    db: Db,
    organizationId: string,
): Promise<CheckInSettingsValue> {
    const row = await db.checkInSettings.upsert({
        where: { organizationId },
        create: { organizationId, posterKey: newPosterKey() },
        update: {},
    });
    return settingsOf(row);
}

/**
 * A change, checked against the rules the boards draw: at least one way
 * stays on; "Nobody, scans only" turns off staff by hand and needs another
 * way on; staff by hand back on sets who marks back to all staff.
 */
export function applyChange(
    current: CheckInRules,
    change: Partial<CheckInRules>,
): CheckInRules {
    const next: CheckInRules = { ...current, ...change };
    if (change.whoMarks === "SCAN") {
        if (!next.poster && !next.ownCode && !next.kiosk) {
            throw new BadRequestException(
                "Turn on another way to check in first. Right now staff checking in by hand is the only one.",
            );
        }
        next.byHand = false;
    }
    if (change.byHand === true && next.whoMarks === "SCAN") {
        next.whoMarks = "STAFF";
    }
    if (!next.poster && !next.ownCode && !next.byHand && !next.kiosk) {
        throw new BadRequestException(
            "Keep at least one way on. Members need a way to check in.",
        );
    }
    if (
        next.windowBefore < WINDOW_BEFORE.min ||
        next.windowBefore > WINDOW_BEFORE.max ||
        next.windowAfter < WINDOW_AFTER.min ||
        next.windowAfter > WINDOW_AFTER.max
    ) {
        throw new BadRequestException(
            "The class window is 15 to 120 minutes before, and 0 to 30 after.",
        );
    }
    return next;
}

/*
 * The tablet at the desk (DEC-313, "Tablet at the desk"): its own link
 * (never printed) shows a code that changes every minute, so a photo of it
 * stops working. A scan carries the code; it is good for ten minutes, long
 * enough to sign in with a texted code.
 */
const TABLET_STEP_MS = 60_000;
export const TABLET_GOOD_FOR_STEPS = 10;

function hmac(key: string, what: string): string {
    return createHmac("sha256", key).update(what).digest("base64url");
}

/*
 * The tablet's secret is keyed by a server secret (the one signed booking
 * links use), never by the poster's key alone: that key is printed in the
 * poster's QR, so anyone with a photo of it could make the tablet's codes
 * (review M2). The poster's key is the nonce: "Print a new poster" retires
 * the tablet's link and codes with it.
 */
function tabletSecret(organizationId: string, posterKey: string): string {
    return hmac(
        siteCodeSecret(),
        `check-in-tablet:${organizationId}:${posterKey}`,
    );
}

/** The tablet page's own key (never printed). */
export function tabletKeyOf(organizationId: string, posterKey: string): string {
    return hmac(tabletSecret(organizationId, posterKey), "tablet").slice(0, 16);
}

export function tabletCode(
    organizationId: string,
    posterKey: string,
    now: number,
): string {
    return hmac(
        tabletSecret(organizationId, posterKey),
        `t:${Math.floor(now / TABLET_STEP_MS)}`,
    ).slice(0, 10);
}

/** Milliseconds until the tablet's code changes. */
export function tabletCodeChangesIn(now: number): number {
    return TABLET_STEP_MS - (now % TABLET_STEP_MS);
}

export function sameSecret(a: string, b: string): boolean {
    const x = Buffer.from(a);
    const y = Buffer.from(b);
    return x.length === y.length && timingSafeEqual(x, y);
}

export function tabletCodeGood(
    organizationId: string,
    posterKey: string,
    code: string,
    now: number,
): boolean {
    for (let i = 0; i < TABLET_GOOD_FOR_STEPS; i++) {
        const at = now - i * TABLET_STEP_MS;
        if (sameSecret(tabletCode(organizationId, posterKey, at), code)) {
            return true;
        }
    }
    return false;
}
