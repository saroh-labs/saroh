import type { Prisma } from "@saroh/database";

import { noticeOf } from "./notice-target";
import type { TeamAlertPayload, WordedAlert } from "./team-alerts";

/**
 * A customer's chat in Messages nobody answered in the business's alert
 * minutes (WA16, DEC-306, U10), queued by `messages.unanswered-alert` in
 * opening hours. Still unanswered when told: the conversation's first
 * unanswered message is still the one it was queued for. To whoever has
 * the chat while they are still on the team, else the business's bell and
 * everyone on the Customer messages row.
 *
 * The bell names the customer as the chat does; the email doesn't (it is
 * Saroh's, DEC-011): fixed words only.
 */

export const UNANSWERED_NOTIFICATION_TYPE = "message.waiting";

type Tx = Prisma.TransactionClient;
type Unanswered = Extract<TeamAlertPayload, { event: "unanswered" }>;

export async function wordUnanswered(
    tx: Tx,
    organizationId: string,
    p: Unanswered,
    now: Date = new Date(),
): Promise<WordedAlert | null> {
    const c = await tx.conversation.findFirst({
        where: { id: p.conversationId, organizationId },
        select: {
            firstUnansweredAt: true,
            assigneeUserId: true,
            profileName: true,
            phone: true,
            contact: { select: { firstName: true, lastName: true } },
        },
    });
    if (c?.firstUnansweredAt?.toISOString() !== p.since) return null;
    const holder = c.assigneeUserId
        ? await tx.membership.findUnique({
              where: {
                  organizationId_userId: {
                      organizationId,
                      userId: c.assigneeUserId,
                  },
              },
              select: { userId: true },
          })
        : null;
    const minutes = Math.max(
        1,
        Math.round((now.getTime() - c.firstUnansweredAt.getTime()) / 60_000),
    );
    const waited =
        minutes >= 120
            ? `${Math.round(minutes / 60)} hours`
            : `${minutes} minutes`;
    const named = [c.contact?.firstName, c.contact?.lastName]
        .filter(Boolean)
        .join(" ")
        .trim();
    // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- blanks fall through
    const who = named || c.profileName?.trim() || c.phone || "A customer";
    return {
        event: "message",
        eventKey: `team:unanswered:${p.conversationId}:${p.since}`,
        notificationId: null,
        ...noticeOf(UNANSWERED_NOTIFICATION_TYPE, {}),
        title: `${who} is waiting for a reply`,
        body: `They wrote ${waited} ago and nobody has answered yet.`,
        mail: {
            heading: "A customer is waiting for a reply",
            body: `They wrote in Messages ${waited} ago and nobody has answered yet.`,
        },
        path: "/messages",
        cta: "Open Messages",
        skipUserId: null,
        ...(holder ? { forUserId: holder.userId } : {}),
    };
}
