import { createHmac } from "node:crypto";

import { Logger } from "@nestjs/common";
import type { Prisma } from "@saroh/database";
import { prisma } from "@saroh/database";

import { visitorHashSecret } from "../../modules/analytics/visitor-hash";
import { ChallengeVerifier } from "../../modules/site-accounts/challenge";
import { accountsHostnames } from "../accounts-origins";
import { mailboxKey } from "../mailbox-key";

/**
 * The per-address cap on the codes and links Saroh's sign-in mails
 * (`@saroh/auth`'s `mayMailCode`): Better Auth's own limit counts the
 * caller only, so many callers could flood one mailbox.
 *
 * Counted from `AccountEmailCodeSend` rows, checked and written in one
 * transaction under a per-address advisory lock, as `claimStart` does for
 * phones (`account-phone/phone-limits.ts`), so a burst can't pass together
 * and the cap holds across API instances and restarts. Every ask counts,
 * whether or not the address has an account.
 *
 * Past the hourly cap a code is not refused (owner, 30 Oct: a refusal would
 * let anyone lock a person out of their codes): it needs the bot challenge
 * (Turnstile), as a site customer's does past its limit (ADR-011). With a
 * valid token it goes. With Turnstile not set up there is no challenge to
 * ask: outside production it goes and Saroh logs it; in production it waits
 * for the hour to free up (03-H2). The 30-second cooldown holds either way.
 *
 * Past 20 in a day every code needs the bot challenge too, and past 50 it
 * is refused until the day's oldest ages out (owner, 14-15 Dec). A refusal
 * at 20 would let anyone lock a person out for a day with 20 cheap asks; the
 * challenge keeps the real person signing in and caps a flood at 50.
 * Saroh's own staff (a live role) are outside the day's counts.
 *
 * shortcut: rows are never swept (an index keeps the count cheap); add a sweep if the table grows large.
 */
const HOUR_MS = 60 * 60 * 1000;

/** Between two codes for one address: the screen's Resend opens at 30 s. */
export const CODE_MAIL_COOLDOWN_SECONDS = 30;
/** Codes for one address in an hour. */
export const CODE_MAILS_PER_ADDRESS_PER_HOUR = 5;
/** Codes for one address in a day before each needs the challenge; staff are not counted. */
export const CODE_MAILS_PER_ADDRESS_PER_DAY = 20;
/** Codes for one address in a day before it is refused; staff are not counted. */
export const CODE_MAILS_PER_ADDRESS_HARD_PER_DAY = 50;

/**
 * The counting key for one mailbox ({@link mailboxKey}): `a+x@` and `a@`,
 * or Gmail's `a.b@` and `ab@`, share one count (LA3-5, DEC-302).
 */
export function emailHash(email: string): string {
    return createHmac("sha256", visitorHashSecret())
        .update(`account-email:${mailboxKey(email)}`)
        .digest("hex");
}

const challenge = new ChallengeVerifier();
const logger = new Logger("CodeMailLimits");
let unconfiguredWarnedAt = 0;

export type CodeMailVerdict =
    { retryAfterSeconds: number } | { challenge: true } | null;

/**
 * Null when a code may go to `email` now (and the ask is recorded); else the
 * wait, or `challenge` when it is past the cap and has no passing token.
 */
export async function claimCodeMail(
    email: string,
    turnstileToken: string | null = null,
    now = new Date(),
    verifier: Pick<
        ChallengeVerifier,
        "configured" | "failsClosed" | "verify"
    > = challenge,
    /** The API address asked: the token must come from its edition's accounts. */
    apiHost: string | null = null,
): Promise<CodeMailVerdict> {
    const hash = emailHash(email);
    // Asked before the lock: a token is only sent after a `challenge` answer.
    const passed = turnstileToken
        ? await verifier.verify(turnstileToken, "", accountsHostnames(apiHost))
        : false;
    return prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`account-email:${hash}`}))`;
        const recent = await tx.accountEmailCodeSend.findMany({
            where: {
                emailHash: hash,
                createdAt: { gt: new Date(now.getTime() - HOUR_MS) },
            },
            orderBy: { createdAt: "desc" },
            take: CODE_MAILS_PER_ADDRESS_PER_HOUR,
            select: { createdAt: true },
        });
        const wait = (freeAt: number) => ({
            retryAfterSeconds: Math.max(
                1,
                Math.ceil((freeAt - now.getTime()) / 1000),
            ),
        });
        if (recent.length > 0) {
            const cooldownEnds =
                recent[0].createdAt.getTime() +
                CODE_MAIL_COOLDOWN_SECONDS * 1000;
            if (cooldownEnds > now.getTime()) return wait(cooldownEnds);
        }
        const today = await tx.accountEmailCodeSend.findMany({
            where: {
                emailHash: hash,
                createdAt: { gt: new Date(now.getTime() - 24 * HOUR_MS) },
            },
            orderBy: { createdAt: "desc" },
            take: CODE_MAILS_PER_ADDRESS_HARD_PER_DAY,
            select: { createdAt: true },
        });
        const pastDay =
            today.length >= CODE_MAILS_PER_ADDRESS_PER_DAY &&
            !(await isStaff(tx, email, now));
        // The time the n-th newest of today's codes ages out of the day.
        const dayFreeAt = (n: number) =>
            today[n - 1].createdAt.getTime() + 24 * HOUR_MS;
        if (pastDay && today.length >= CODE_MAILS_PER_ADDRESS_HARD_PER_DAY)
            return wait(dayFreeAt(CODE_MAILS_PER_ADDRESS_HARD_PER_DAY));
        const pastHour = recent.length >= CODE_MAILS_PER_ADDRESS_PER_HOUR;
        if (pastHour || pastDay) {
            if (verifier.configured) {
                if (!passed) return { challenge: true } as const;
            } else if (verifier.failsClosed) {
                // Production with no bot check (03-H2): past a cap, wait
                // for it to free up instead.
                return wait(
                    pastDay
                        ? dayFreeAt(CODE_MAILS_PER_ADDRESS_PER_DAY)
                        : recent[recent.length - 1].createdAt.getTime() +
                              HOUR_MS,
                );
            } else if (now.getTime() - unconfiguredWarnedAt > HOUR_MS) {
                unconfiguredWarnedAt = now.getTime();
                logger.error(
                    "account_email_challenge_not_configured: an address past its code cap got a code with no bot check; set TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY",
                );
            }
        }
        await tx.accountEmailCodeSend.create({
            data: { emailHash: hash, createdAt: now },
        });
        return null;
    });
}

/** A Saroh staff account with a live role: outside the day's counts. */
async function isStaff(
    tx: Prisma.TransactionClient,
    email: string,
    now: Date,
): Promise<boolean> {
    const staff = await tx.platformAdmin.findFirst({
        // Exact match on the stored lower-cased address: an insensitive
        // match is an ILIKE, where `%` and `_` are wildcards.
        where: {
            revokedAt: null,
            user: { email: email.trim().toLowerCase() },
            roleAssignments: {
                some: {
                    revokedAt: null,
                    OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
                },
            },
        },
        select: { id: true },
    });
    return staff !== null;
}
