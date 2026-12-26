import type { ConversationMessageStatus } from "@saroh/database";

/**
 * Meta's statuses arrive out of order and more than once, so an outbound
 * message's status only moves forward: QUEUED → SENT → DELIVERED → READ.
 * FAILED is reached only from QUEUED or SENT (Meta can send `failed` after
 * `delivered` for a message it then couldn't show; the person still got it).
 *
 * The statuses a message may be in for `next` to be written: the update is
 * `WHERE status IN (fromStatuses(next))`, one statement, so two webhooks
 * racing can never move it back.
 */
const FROM: Readonly<
    Record<
        Exclude<ConversationMessageStatus, "RECEIVED" | "QUEUED">,
        ConversationMessageStatus[]
    >
> = {
    SENT: ["QUEUED"],
    DELIVERED: ["QUEUED", "SENT"],
    READ: ["QUEUED", "SENT", "DELIVERED"],
    FAILED: ["QUEUED", "SENT"],
};

export type ForwardStatus = keyof typeof FROM;

export function fromStatuses(next: ForwardStatus): ConversationMessageStatus[] {
    return FROM[next];
}

/** Meta's status word as ours; `played` (a voice note) counts as read. Else null. */
export function forwardStatusOf(meta: string): ForwardStatus | null {
    switch (meta.toLowerCase()) {
        case "sent":
            return "SENT";
        case "delivered":
            return "DELIVERED";
        case "read":
        case "played":
            return "READ";
        case "failed":
            return "FAILED";
        default:
            return null;
    }
}
