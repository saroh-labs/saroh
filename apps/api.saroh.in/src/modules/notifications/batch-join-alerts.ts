import type { Prisma } from "@saroh/database";

import { cleanBusinessName } from "../site-accounts/sender-name";
import { noticeOf } from "./notice-target";
import type { TeamAlertPayload, WordedAlert } from "./team-alerts";

/**
 * Someone asked to join a batch that needs the business's yes (DEC-315),
 * from the site or off its waitlist: on the New booking row, like a booking
 * request. Read again when it runs: one answered or taken back since says
 * nothing. Saroh's email names nobody (DEC-011 as amended 2026-10-07).
 */
export const BATCH_JOIN_NOTIFICATION_TYPE = "booking.batch_join" as const;

export async function wordBatchJoin(
    tx: Prisma.TransactionClient,
    organizationId: string,
    p: Extract<TeamAlertPayload, { event: "batch-join" }>,
): Promise<WordedAlert | null> {
    const e = await tx.batchEnrollment.findFirst({
        where: { id: p.enrollmentId, organizationId, status: "PENDING" },
        select: {
            id: true,
            batch: { select: { name: true } },
            contact: { select: { firstName: true, lastName: true } },
        },
    });
    if (!e) return null;
    const who =
        [e.contact.firstName, e.contact.lastName]
            .filter(Boolean)
            .join(" ")
            .trim() || "Someone";
    const body =
        "Their place is held, and no class is booked until you approve it.";
    return {
        event: "booking",
        eventKey: `team:batch-join:${e.id}`,
        notificationId: null,
        ...noticeOf(BATCH_JOIN_NOTIFICATION_TYPE, {}),
        title: `${who} asked to join ${e.batch.name}`,
        body,
        mail: {
            heading: "Someone asked to join a batch",
            body: `${cleanBusinessName(e.batch.name, "A batch")}. ${body}`,
        },
        path: "/bookings/batches",
        skipUserId: null,
        cta: "Open batches",
    };
}
