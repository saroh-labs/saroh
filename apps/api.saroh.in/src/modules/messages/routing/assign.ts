import type { Prisma } from "@saroh/database";

import { teamHolding } from "../../organizations/team-powers";

type Tx = Prisma.TransactionClient;

/**
 * Who a new chat goes to (WA16, DEC-306) — a new conversation, or one
 * nobody has coming back after Done — as Messages › Team and alerts says:
 * - NONE: nobody; it waits in the inbox for whoever answers first.
 * - ROTATION: the next person in turn — everyone who may answer messages
 *   (`message:write`, not paused past the plan) and isn't left out of new
 *   chats, by user id, after whoever had the last one.
 * - STICKY: whoever last answered this customer, or had their last chat,
 *   while still in turn; else ROTATION. A chat someone has stays theirs.
 *
 * Inside the caller's transaction, for any channel (WhatsApp here, website
 * chat later). The settings row is locked, so two new chats at once take
 * two turns; a conversation someone already has is never moved. Returns who
 * got it, or null.
 */
export async function assignNewConversation(
    tx: Tx,
    organizationId: string,
    conversationId: string,
    contactId: string | null,
): Promise<string | null> {
    const rows = await tx.$queryRaw<
        {
            assignMode: string;
            notInRotation: string[];
            lastAssignedUserId: string | null;
        }[]
    >`SELECT "assignMode"::text AS "assignMode", "notInRotation", "lastAssignedUserId"
      FROM "MessagesSettings" WHERE "organizationId" = ${organizationId} FOR UPDATE`;
    if (rows.length === 0 || rows[0].assignMode === "NONE") return null;
    const settings = rows[0];

    const out = new Set(settings.notInRotation);
    const inTurn = (await teamHolding(organizationId, "message:write", tx))
        .map((m) => m.userId)
        .filter((id) => !out.has(id))
        .sort();
    if (inTurn.length === 0) return null;

    let userId: string | null = null;
    if (settings.assignMode === "STICKY") {
        userId = await lastHandler(
            tx,
            organizationId,
            contactId,
            conversationId,
            inTurn,
        );
    }
    const byTurn = !userId;
    if (!userId) {
        const last = settings.lastAssignedUserId;
        userId =
            (last ? inTurn.find((id) => id > last) : undefined) ?? inTurn[0];
    }

    const { count } = await tx.conversation.updateMany({
        where: { id: conversationId, organizationId, assigneeUserId: null },
        data: { assigneeUserId: userId },
    });
    if (count === 0) return null;
    if (byTurn) {
        await tx.messagesSettings.update({
            where: { organizationId },
            data: { lastAssignedUserId: userId },
        });
    }
    return userId;
}

/**
 * Who last wrote to this customer from the inbox (in any of their chats, or
 * this one for someone not yet a customer), else had their latest chat,
 * while still in turn.
 */
async function lastHandler(
    tx: Tx,
    organizationId: string,
    contactId: string | null,
    conversationId: string,
    inTurn: readonly string[],
): Promise<string | null> {
    const wrote = await tx.conversationMessage.findFirst({
        where: {
            organizationId,
            direction: "OUT",
            authorUserId: { in: [...inTurn] },
            ...(contactId
                ? { conversation: { contactId } }
                : { conversationId }),
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { authorUserId: true },
    });
    if (wrote?.authorUserId) return wrote.authorUserId;
    if (!contactId) return null;
    const had = await tx.conversation.findFirst({
        where: {
            organizationId,
            contactId,
            assigneeUserId: { in: [...inTurn] },
        },
        orderBy: [{ lastMessageAt: "desc" }, { id: "desc" }],
        select: { assigneeUserId: true },
    });
    return had?.assigneeUserId ?? null;
}
