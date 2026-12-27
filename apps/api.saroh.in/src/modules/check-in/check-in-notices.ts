import { Injectable, Logger } from "@nestjs/common";
import type { Job, Prisma } from "@saroh/database";
import { prisma, runInOrgContext } from "@saroh/database";
import { DateTime } from "luxon";

import { appBase, editionOf } from "../../common/app-url";
import { sendTeamAlertEmail } from "../../common/email";
import { timeWords } from "../../common/words-format";
import { businessTimezone } from "../bookings/staff-availability";
import { teamPowers } from "../organizations/team-powers";
import { enqueueCustomerNotice } from "../site-accounts/customer-notify-queue";
import { cleanBusinessName } from "../site-accounts/sender-name";
import type { MEMBER_EMAIL, OWNER_NOTICE } from "./check-in-settings";
import { standingsOf } from "./standing";

/*
 * The emails a check-in sends (DEC-313, Check-in settings):
 *
 * - "Email to the member after check-in": none (Recommended), only when
 *   something is wrong (their membership has ended), or after every
 *   check-in. A CHECK_IN customer notice in the business's words and look,
 *   once per visit (`check-in:<visitId>`).
 * - "How you hear about an ended membership": in the app (Recommended, the
 *   notice on Today), an email each time, or one email each evening
 *   listing the day's. Saroh's own email to the owner (DEC-309), never a
 *   customer's words: the member is named by first name only.
 *
 * Queued on the scan's own transaction (the outbox). Each send is once
 * only: the member's by the notice's key, the owner's each-time email by
 * `Visit.ownerToldAt` set before it goes, the evening one by
 * `CheckInSettings.summaryThrough` moved under the row's lock. The evening
 * job is queued by the first flagged visit of the day, not a chain: a day
 * with none sends nothing.
 *
 * The each-time email is capped a day per business (`OWNER_EMAILS_A_DAY`,
 * security review 23 Dec): past it, the day's other flagged visits go in
 * one evening email, so a queue of scans can't fill the owner's inbox or
 * run up the business's sending.
 */

export const CHECK_IN_OWNER_TYPE = "check-in.owner";
export const CHECK_IN_SUMMARY_TYPE = "check-in.summary";

/** The evening email's hour, in the business's time. */
export const SUMMARY_HOUR = 20;

/** The most each-time emails the owner gets about one business in a day. */
export const OWNER_EMAILS_A_DAY = 20;

/** The most visits one evening email names; the rest are counted. */
export const SUMMARY_LINES = 50;

type Tx = Prisma.TransactionClient;

export interface CheckInNoticeRules {
    memberEmail: (typeof MEMBER_EMAIL)[number];
    ownerNotice: (typeof OWNER_NOTICE)[number];
}

/** The member's notice key: once per visit. */
export function checkInNoticeKey(visitId: string): string {
    return `check-in:${visitId}`;
}

/** Whether the member is emailed about this check-in. */
export function emailsMember(
    rules: CheckInNoticeRules,
    flagged: boolean,
): boolean {
    return (
        rules.memberEmail === "EVERY" ||
        (rules.memberEmail === "WRONG" && flagged)
    );
}

/**
 * When the evening email goes for a flagged visit at `now`: 8 pm the
 * business's day, or straight away for one after it, which still lists
 * every flagged visit not yet told of.
 */
export function summaryRunAt(now: Date, zone: string): Date {
    const evening = DateTime.fromJSDate(now, { zone })
        .set({ hour: SUMMARY_HOUR, minute: 0, second: 0, millisecond: 0 })
        .toJSDate();
    return evening > now ? evening : now;
}

/**
 * When the evening email goes for a visit past the day's cap: 8 pm, today's
 * or (after it) tomorrow's, never straight away.
 */
export function cappedRunAt(now: Date, zone: string): Date {
    const evening = DateTime.fromJSDate(now, { zone }).set({
        hour: SUMMARY_HOUR,
        minute: 0,
        second: 0,
        millisecond: 0,
    });
    return (
        evening.toJSDate() > now ? evening : evening.plus({ days: 1 })
    ).toJSDate();
}

/** Queue what this check-in sends, on the scan's transaction. */
export async function queueCheckInNotices(
    tx: Tx,
    rules: CheckInNoticeRules,
    visit: { id: string; organizationId: string; flagged: boolean },
    now: Date,
    zone: string,
): Promise<void> {
    const { id, organizationId, flagged } = visit;
    if (emailsMember(rules, flagged)) {
        await enqueueCustomerNotice(tx, organizationId, {
            kind: "CHECK_IN",
            eventKey: checkInNoticeKey(id),
            visitId: id,
        });
    }
    if (!flagged || rules.ownerNotice === "APP") return;
    // One flagged scan at a time per business, so two at once can't both
    // count under the cap or both queue an evening email.
    await tx.$queryRaw`SELECT "organizationId" FROM "CheckInSettings" WHERE "organizationId" = ${organizationId} FOR UPDATE`;
    const dayStart = DateTime.fromJSDate(now, { zone })
        .startOf("day")
        .toJSDate();
    const capped =
        rules.ownerNotice === "EACH" &&
        (await tx.job.count({
            where: {
                organizationId,
                type: CHECK_IN_OWNER_TYPE,
                createdAt: { gte: dayStart },
            },
        })) >= OWNER_EMAILS_A_DAY;
    if (rules.ownerNotice === "EACH" && !capped) {
        await tx.job.create({
            data: {
                organizationId,
                type: CHECK_IN_OWNER_TYPE,
                payload: { visitId: id },
            },
            select: { id: true },
        });
    } else if (capped || rules.ownerNotice === "DAILY") {
        const waiting = await tx.job.findFirst({
            where: {
                organizationId,
                type: CHECK_IN_SUMMARY_TYPE,
                status: "PENDING",
            },
            select: { id: true },
        });
        if (capped && !waiting) {
            // The evening email lists from where the last one stopped: for
            // a business that had none, from the start of today. Never moved
            // while one waits: last night's visits past the cap are in it.
            await tx.checkInSettings.updateMany({
                where: {
                    organizationId,
                    OR: [
                        { summaryThrough: null },
                        { summaryThrough: { lt: dayStart } },
                    ],
                },
                data: { summaryThrough: dayStart },
            });
        }
        if (!waiting) {
            await tx.job.create({
                data: {
                    organizationId,
                    type: CHECK_IN_SUMMARY_TYPE,
                    payload: {},
                    runAt: capped
                        ? cappedRunAt(now, zone)
                        : summaryRunAt(now, zone),
                },
                select: { id: true },
            });
        }
    }
}

/** The business's owners with an email: who the owner's emails go to. */
async function ownerEmails(organizationId: string): Promise<string[]> {
    const team = await teamPowers(organizationId);
    return [
        ...new Set(
            team
                .filter((m) => m.role === "OWNER" && m.email !== "")
                .map((m) => m.email),
        ),
    ];
}

/** "Asha", or "A member": Saroh's email names a member by first name only. */
function firstNameOf(name: string | null | undefined): string {
    const first = name?.trim().split(/\s+/)[0];
    return first ? cleanBusinessName(first, "A member") : "A member";
}

const FOOTER = (business: string) =>
    `You get this because you own ${business} in Saroh and its Check-in settings email you about ended memberships. You can change it in Bookings › Check-in.`;

async function sendToOwners(
    organizationId: string,
    mail: { subject: string; heading: string; body: string },
): Promise<void> {
    const [to, edition, org] = await Promise.all([
        ownerEmails(organizationId),
        editionOf(organizationId),
        prisma.organization.findUnique({
            where: { id: organizationId },
            select: { name: true },
        }),
    ]);
    const business = cleanBusinessName(org?.name ?? "", "your business");
    for (const email of to) {
        await sendTeamAlertEmail(
            email,
            {
                ...mail,
                url: `${appBase(edition)}/bookings/today`,
                cta: "Open Today",
                footer: FOOTER(business),
            },
            edition,
        );
    }
}

/** `check-in.owner`: one flagged visit, emailed to the owner once. */
@Injectable()
export class CheckInOwnerHandler {
    private readonly logger = new Logger(CheckInOwnerHandler.name);

    readonly handle = async (job: Job): Promise<void> => {
        const p = job.payload as { visitId?: unknown } | null;
        const organizationId = job.organizationId;
        if (!organizationId || typeof p?.visitId !== "string") {
            this.logger.warn(
                `${CHECK_IN_OWNER_TYPE} job ${job.id} names no visit`,
            );
            return;
        }
        const visitId = p.visitId;
        const told = await runInOrgContext(organizationId, () =>
            prisma.$transaction(async (tx) => {
                // The durable record before the email: a second run finds it set.
                const won = await tx.visit.updateMany({
                    where: {
                        id: visitId,
                        organizationId,
                        flag: { not: null },
                        ownerToldAt: null,
                    },
                    data: { ownerToldAt: new Date() },
                });
                if (won.count === 0) return null;
                const v = await tx.visit.findUniqueOrThrow({
                    where: { id: visitId },
                    select: {
                        at: true,
                        contactId: true,
                        contact: { select: { firstName: true } },
                    },
                });
                const standing = (
                    await standingsOf(
                        tx,
                        organizationId,
                        [v.contactId],
                        new Date(),
                    )
                ).get(v.contactId);
                return {
                    paused: standing?.kind === "PAUSED",
                    who: firstNameOf(v.contact.firstName),
                    at: timeWords(
                        v.at,
                        await businessTimezone(tx, organizationId),
                    ),
                };
            }),
        );
        if (!told) return;
        const kind = told.paused ? "a paused" : "an ended";
        await sendToOwners(organizationId, {
            subject: `${told.who} checked in with ${kind} membership`,
            heading: `A member checked in with ${kind} membership`,
            body: `${told.who} checked in at ${told.at}. Their membership ${told.paused ? "is paused" : "has ended"}, so the visit is flagged on Today. Ask them to ${told.paused ? "resume" : "renew"} or pay at the desk.`,
        });
    };
}

/** `check-in.summary`: the evening's list of flagged visits not yet told of. */
@Injectable()
export class CheckInSummaryHandler {
    readonly handle = async (job: Job): Promise<void> => {
        const organizationId = job.organizationId;
        if (!organizationId) return;
        const now = new Date();
        const { lines, paused } = await runInOrgContext(organizationId, () =>
            prisma.$transaction(async (tx) => {
                await tx.$queryRaw`SELECT "organizationId" FROM "CheckInSettings" WHERE "organizationId" = ${organizationId} FOR UPDATE`;
                const settings = await tx.checkInSettings.findUnique({
                    where: { organizationId },
                    select: { summaryThrough: true },
                });
                if (!settings) return { lines: [], paused: 0 };
                const zone = await businessTimezone(tx, organizationId);
                const since =
                    settings.summaryThrough ??
                    DateTime.fromJSDate(now, { zone })
                        .startOf("day")
                        .toJSDate();
                const visits = await tx.visit.findMany({
                    where: {
                        organizationId,
                        flag: { not: null },
                        // One already emailed on its own isn't listed again.
                        ownerToldAt: null,
                        at: { gt: since, lte: now },
                    },
                    orderBy: { at: "asc" },
                    select: {
                        at: true,
                        contactId: true,
                        contact: { select: { firstName: true } },
                    },
                });
                const standings = await standingsOf(
                    tx,
                    organizationId,
                    visits.map((v) => v.contactId),
                    now,
                );
                const isPaused = (v: { contactId: string }) =>
                    standings.get(v.contactId)?.kind === "PAUSED";
                await tx.checkInSettings.update({
                    where: { organizationId },
                    data: { summaryThrough: now },
                });
                return {
                    lines: visits.map(
                        (v) =>
                            `${firstNameOf(v.contact.firstName)} at ${timeWords(v.at, zone)}${isPaused(v) ? " (paused)" : ""}`,
                    ),
                    paused: visits.filter(isPaused).length,
                };
            }),
        );
        if (lines.length === 0) return;
        const n = lines.length;
        const kind =
            paused === 0
                ? "an ended"
                : paused === n
                  ? "a paused"
                  : "an ended or paused";
        await sendToOwners(organizationId, {
            subject: `${n} check-in${n === 1 ? "" : "s"} with ${kind} membership today`,
            heading: `Today's check-ins with ${kind} membership`,
            body: `${lines.slice(0, SUMMARY_LINES).join(", ")}${n > SUMMARY_LINES ? ` and ${n - SUMMARY_LINES} more` : ""}. Each visit is flagged on Today. Ask them to ${paused === 0 ? "renew" : paused === n ? "resume" : "renew, resume"} or pay at the desk.`,
        });
    };
}
