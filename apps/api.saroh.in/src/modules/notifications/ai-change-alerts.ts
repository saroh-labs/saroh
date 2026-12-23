import type { Prisma } from "@saroh/database";
import { DateTime } from "luxon";

import { cleanBusinessName } from "../site-accounts/sender-name";
import { noticeOf } from "./notice-target";
import type { TeamAlertPayload, WordedAlert } from "./team-alerts";

/**
 * "An AI app made a change" (DEC-308, Top 8, Owner emails board): the
 * first change a connected AI app (Claude, ChatGPT, a key) makes in a
 * business's day, told to the owners and to whoever connected the app, in
 * the bell and by email, on the "Changes by AI apps" row. Later changes
 * that day by the same connection are claimed already, so told once; they
 * are all in the app's activity. Ask AI in the app never queues it.
 *
 * The email is in Saroh's words: the app, the person (names the business
 * typed, cleaned) and what was done ("Cancelled a booking"), never a
 * customer's name or an id; the bell carries the activity's own line.
 */

export const AI_CHANGE_NOTIFICATION_TYPE = "ai.change" as const;

/** Where the app's activity and its switch are. */
export const AI_APPS_PATH = "/settings/developers/ai";

type Tx = Prisma.TransactionClient;

export async function wordAiChange(
    tx: Tx,
    organizationId: string,
    p: Extract<TeamAlertPayload, { event: "ai" }>,
): Promise<WordedAlert | null> {
    const row = await tx.mcpActivity.findFirst({
        where: { id: p.activityId, organizationId },
        select: {
            id: true,
            clientName: true,
            summary: true,
            userId: true,
            connectionId: true,
            createdAt: true,
        },
    });
    if (!row) return null;
    const [person, profile] = await Promise.all([
        row.userId
            ? tx.user.findUnique({
                  where: { id: row.userId },
                  select: { name: true },
              })
            : null,
        tx.businessProfile.findUnique({
            where: { organizationId },
            select: { timezone: true },
        }),
    ]);
    const app = cleanBusinessName(row.clientName, "An AI app");
    const who = cleanBusinessName(person?.name ?? "", "Someone");
    const did = p.did?.trim() ? p.did.trim() : "Made a change";
    return {
        event: "ai",
        // One a day per connection: the day's first change is the one told.
        eventKey: aiChangeKey(
            row.connectionId ?? row.id,
            row.createdAt,
            profile?.timezone,
        ),
        notificationId: null,
        ...noticeOf(AI_CHANGE_NOTIFICATION_TYPE, {}),
        title: `${app} made a change`,
        body: `${who} asked ${app}: ${row.summary}`,
        mail: {
            heading: `${app} made a change`,
            body: `${who} asked ${app}, and it's done: ${lowerFirst(did)}. Open Saroh to see it, and to turn the app off. Later changes today are in the app's activity.`,
        },
        path: AI_APPS_PATH,
        skipUserId: null,
        cta: "See it in Saroh",
        ownersAnd: row.userId,
    };
}

/**
 * The claim a connection's day of changes is told under: one a day, the
 * business's day. Read before a change's alert is queued, so a day
 * already told queues nothing.
 */
export function aiChangeKey(
    connectionId: string,
    at: Date,
    timezone: string | null | undefined,
): string {
    // A cleared zone is stored as "", which is no zone.
    const zone = [timezone].find(Boolean) ?? "UTC";
    const day =
        DateTime.fromJSDate(at, { zone }).toISODate() ??
        at.toISOString().slice(0, 10);
    return `team:ai:${connectionId}:${day}`;
}

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
