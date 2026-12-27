import type { AskAiDraftCard, AskAiDraftResult } from "@saroh/api-contract";
import type { AskAiDraft, AskAiDraftStatus } from "@saroh/database";
import { outsideOrgContext, prisma, runInOrgContext } from "@saroh/database";

import type { OrganizationContext } from "../../../common/types/organization-context";
import { openDraftBody } from "../history/sealing";

/*
 * A draft's row as it is stored (DEC-308 draft states): its state in the
 * card's words, and its sealed body opened. Apart from `drafts.service.ts`
 * so a conversation's read can draw its cards without the drafting service.
 */

export const STATUS: Record<AskAiDraftStatus, AskAiDraftCard["status"]> = {
    DRAFTED: "drafted",
    SAVING: "saving",
    CONFIRMED: "confirmed",
    FAILED: "failed",
    UNDONE: "undone",
    EXPIRED: "expired",
    REFUSED: "refused",
    HANDED_OFF: "handed_off",
};

export interface DraftRowRef {
    id: string;
    organizationId: string;
    conversationId: string | null;
    connectionId?: string | null;
}

/** What a draft's seal is bound to: its conversation, or an AI app's connection. */
export function bindingOf(row: DraftRowRef) {
    return {
        organizationId: row.organizationId,
        conversationId: row.conversationId ?? `mcp:${row.connectionId ?? ""}`,
        rowId: row.id,
    };
}

export function openRow<T>(
    row: DraftRowRef &
        Pick<AskAiDraft, "bodyCiphertext" | "bodyIv" | "bodyAuthTag">,
): T {
    return openDraftBody<T>(
        {
            ciphertext: row.bodyCiphertext,
            iv: row.bodyIv,
            authTag: row.bodyAuthTag,
        },
        bindingOf(row),
    );
}

/**
 * Each of a conversation's drafts as it stands now, by id: what a reload
 * of Ask AI draws in place of the card the turn first showed (a waiting
 * draft past its day reads as expired). One that can't be opened is left
 * out, so its turn's own card shows.
 */
export async function storedDraftCards(
    ctx: Pick<OrganizationContext, "organizationId" | "userId">,
    conversationId: string,
): Promise<Map<string, AskAiDraftCard>> {
    const org = ctx.organizationId;
    const rows = await asBusiness(org, () =>
        prisma.askAiDraft.findMany({
            where: { organizationId: org, userId: ctx.userId, conversationId },
        }),
    );
    const now = Date.now();
    const cards = new Map<string, AskAiDraftCard>();
    for (const row of rows) {
        try {
            const { card, result } = openRow<{
                card: AskAiDraftCard;
                result?: AskAiDraftResult;
            }>(row);
            const status =
                row.status === "DRAFTED" && now >= row.expiresAt.getTime()
                    ? "expired"
                    : STATUS[row.status];
            cards.set(row.id, {
                ...card,
                status,
                canUndo:
                    status === "confirmed" &&
                    !!result?.canUndo &&
                    now < row.expiresAt.getTime(),
            });
        } catch {
            // Sealed under a key no longer held: the turn's card stands.
        }
    }
    return cards;
}

const asBusiness = <T>(organizationId: string, fn: () => Promise<T>) =>
    outsideOrgContext(() => runInOrgContext(organizationId, fn));
