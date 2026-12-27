import { Injectable, Logger } from "@nestjs/common";
import type { Job, Prisma } from "@saroh/database";
import { prisma, runInOrgContext } from "@saroh/database";

import { enqueueTeamAlert } from "../../notifications/team-alerts";
import { openState } from "./open-hours";

/** Tells the team about a chat nobody answered (WA16). */
export const UNANSWERED_ALERT_TYPE = "messages.unanswered-alert";

type Tx = Prisma.TransactionClient;

/**
 * Queue the check for a stretch of unanswered customer messages that just
 * began at `since`, due after the business's alert minutes. Nothing when
 * the alert is off. In the caller's transaction, beside the message.
 */
export async function queueUnansweredCheck(
    tx: Tx,
    organizationId: string,
    conversationId: string,
    since: Date,
): Promise<void> {
    const settings = await tx.messagesSettings.findUnique({
        where: { organizationId },
        select: { alertAfterMinutes: true },
    });
    // No row: the schema's default, ten minutes, as Settings shows it.
    const minutes = settings ? settings.alertAfterMinutes : 10;
    if (minutes === null) return;
    await tx.job.create({
        data: {
            organizationId,
            type: UNANSWERED_ALERT_TYPE,
            payload: { conversationId, since: since.toISOString() },
            runAt: new Date(since.getTime() + minutes * 60_000),
        },
    });
}

/**
 * `messages.unanswered-alert`: a customer's message still has no reply from
 * the team after the set minutes. Read again when it runs: answered since
 * (the stretch it was queued for ended), or the alert turned off, and it
 * does nothing; the minutes made longer, and it waits for them. Outside
 * opening hours it waits for the business to open (DEC-299). Then one
 * `team.alert` (`unanswered`), claimed per stretch, to whoever has the chat,
 * else everyone who reads messages.
 */
@Injectable()
export class UnansweredAlertJob {
    private readonly logger = new Logger(UnansweredAlertJob.name);

    readonly handle = async (job: Job): Promise<void> => {
        const p = job.payload as { conversationId?: unknown; since?: unknown };
        const organizationId = job.organizationId;
        if (
            !organizationId ||
            typeof p.conversationId !== "string" ||
            typeof p.since !== "string"
        ) {
            this.logger.warn(
                `${UNANSWERED_ALERT_TYPE} job ${job.id} names nothing`,
            );
            return;
        }
        const conversationId = p.conversationId;
        const since = new Date(p.since);
        await runInOrgContext(organizationId, () =>
            prisma.$transaction((tx) =>
                checkUnanswered(tx, organizationId, conversationId, since),
            ),
        );
    };
}

/** What the job decided: told, put off until `at`, or nothing to tell. */
export type UnansweredOutcome =
    | { told: true }
    | { told: false; until: Date }
    | { told: false; until?: undefined };

export async function checkUnanswered(
    tx: Tx,
    organizationId: string,
    conversationId: string,
    since: Date,
    now: Date = new Date(),
): Promise<UnansweredOutcome> {
    const c = await tx.conversation.findFirst({
        where: { id: conversationId, organizationId },
        select: { firstUnansweredAt: true },
    });
    // Answered since; a later stretch has its own check. An older message
    // that came in late moves the stretch earlier: still this one.
    const start = c?.firstUnansweredAt;
    if (!start || start > since) return { told: false };
    const settings = await tx.messagesSettings.findUnique({
        where: { organizationId },
        select: { alertAfterMinutes: true },
    });
    const minutes = settings ? settings.alertAfterMinutes : 10;
    if (minutes === null) return { told: false };
    const due = new Date(start.getTime() + minutes * 60_000);
    let until: Date | null = due > now ? due : null;
    if (!until) {
        const state = await openState(tx, organizationId, now);
        if (!state.open && state.opensAt) until = state.opensAt;
    }
    if (until) {
        await tx.job.create({
            data: {
                organizationId,
                type: UNANSWERED_ALERT_TYPE,
                payload: { conversationId, since: start.toISOString() },
                runAt: until,
            },
        });
        return { told: false, until };
    }
    await enqueueTeamAlert(tx, organizationId, {
        event: "unanswered",
        conversationId,
        since: start.toISOString(),
    });
    return { told: true };
}
