import type { Prisma } from "@saroh/database";
import { prisma } from "@saroh/database";

import { enqueueTeamAlert } from "../../notifications/team-alerts";

/**
 * A business's WhatsApp health (WA15, DEC-306): what Meta last said of the
 * number and its account, kept on `MessageChannel.health`. Written by the
 * health webhooks (`health-fields.ts`) and the daily refresh
 * (`health-refresh.job.ts`); a change that takes something away tells the
 * team once (`whatsapp-alerts.ts`).
 */
export interface Health {
    /** GREEN | YELLOW | RED | UNKNOWN. */
    quality?: string | null;
    /** The quality before the last change, for "Was High last week". */
    previousQuality?: string | null;
    qualityAt?: string | null;
    /** TIER_250 … UNLIMITED. */
    messagingLimit?: string | null;
    payment?: "OK" | "MISSING" | null;
    /** The Business app last opened on the phone (coexistence), ISO. */
    appOpenedAt?: string | null;
    /** The display name's review: APPROVED | REJECTED | PENDING | DEFERRED. */
    nameDecision?: string | null;
    /** The account's review: APPROVED | REJECTED | PENDING | DEFERRED. */
    review?: string | null;
    /** Meta's last account event (`account_update`), e.g. ACCOUNT_RESTRICTION. */
    accountEvent?: string | null;
    /** Saroh was removed from the account in Meta: Reconnect. */
    removed?: boolean;
    /** Meta's open account alerts (`account_alerts`), by type. */
    alerts?: { type: string; severity: string | null; at: string }[];
    refreshedAt?: string | null;
    /** The `appOpenedAt` the team was last told was 14 days old: told once per lapse. */
    idleToldFor?: string | null;
}

/** WhatsApp disconnects a coexistence number when the app isn't opened in 14 days. */
export const APP_IDLE_DAYS = 14;
const DAY_MS = 86_400_000;

const QUALITY_RANK: Record<string, number> = { GREEN: 3, YELLOW: 2, RED: 1 };

/** The Business app hasn't been opened for 14 days on a coexistence number. */
export function appIdle(
    h: Health,
    coexistence: boolean,
    now: Date = new Date(),
): boolean {
    if (!coexistence || !h.appOpenedAt) return false;
    return now.getTime() - Date.parse(h.appOpenedAt) >= APP_IDLE_DAYS * DAY_MS;
}

export function healthOf(json: unknown): Health {
    return json && typeof json === "object" && !Array.isArray(json) ? json : {};
}

type Tx = Prisma.TransactionClient;

/**
 * Merge what Meta said into the channel's health under a row lock, and
 * queue a team alert for each thing that got worse: quality down, the daily
 * limit changed, no payment method, the Business app idle for 14 days. A
 * replay finds nothing changed and tells nobody again.
 */
export async function updateHealth(
    organizationId: string,
    channelId: string,
    patch: Health,
    extra?: { status?: "ATTENTION"; name?: string },
    now: Date = new Date(),
): Promise<void> {
    await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "MessageChannel" WHERE id = ${channelId} FOR UPDATE`;
        const row = await tx.messageChannel.findFirst({
            where: { id: channelId, organizationId },
            select: { health: true, coexistence: true, status: true },
        });
        if (!row || row.status === "DISCONNECTED") return;
        const prev = healthOf(row.health);
        const next: Health = { ...prev, ...patch };
        const at = now.toISOString();
        if (patch.quality && patch.quality !== prev.quality) {
            next.previousQuality = prev.quality ?? null;
            next.qualityAt = at;
        }
        await alertChanges(tx, organizationId, channelId, prev, next, {
            coexistence: row.coexistence,
            at,
            now,
        });
        await tx.messageChannel.update({
            where: { id: channelId },
            data: {
                health: next as Prisma.InputJsonValue,
                ...(extra?.status ? { status: extra.status } : {}),
                ...(extra?.name ? { name: extra.name } : {}),
            },
        });
    });
}

async function alertChanges(
    tx: Tx,
    organizationId: string,
    channelId: string,
    prev: Health,
    next: Health,
    o: { coexistence: boolean; at: string; now: Date },
): Promise<void> {
    const tell = (
        about: "quality" | "limit" | "payment" | "inactive",
        value: string,
    ) =>
        enqueueTeamAlert(tx, organizationId, {
            event: "whatsapp",
            about,
            channelId,
            value,
            since: o.at,
        });
    const was = QUALITY_RANK[prev.quality ?? ""] ?? 0;
    const is = QUALITY_RANK[next.quality ?? ""] ?? 0;
    if (was > 0 && is > 0 && is < was && next.quality) {
        await tell("quality", next.quality);
    }
    if (
        prev.messagingLimit &&
        next.messagingLimit &&
        prev.messagingLimit !== next.messagingLimit
    ) {
        await tell("limit", next.messagingLimit);
    }
    if (prev.payment !== "MISSING" && next.payment === "MISSING") {
        await tell("payment", "MISSING");
    }
    if (
        appIdle(next, o.coexistence, o.now) &&
        next.appOpenedAt &&
        next.idleToldFor !== next.appOpenedAt
    ) {
        // Mutates `next` before it is written: told once per lapse.
        next.idleToldFor = next.appOpenedAt;
        await tell("inactive", next.appOpenedAt);
    }
}
