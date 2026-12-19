import { prisma } from "@saroh/database";

import { enqueueTeamAlert } from "../../notifications/team-alerts";
import { templateStatusUpdate } from "../templates/template-fields";
import type { FieldChange } from "../webhook/field-change";
import type { Health } from "./health";
import { healthOf, updateHealth } from "./health";

/**
 * Meta's health webhooks for a business's WhatsApp (WA15, DEC-306, U9),
 * applied to `MessageChannel.health`. Shapes are Meta's webhook reference;
 * the ones marked unverified haven't been seen on a live account yet. Each
 * is idempotent: a replay finds the health already so and tells nobody.
 */

type Obj = Record<string, unknown>;

const obj = (v: unknown): Obj =>
    v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {};
const text = (v: unknown): string | null =>
    typeof v === "string" && v !== "" ? v : null;

/**
 * `phone_number_quality_update`: `current_limit` is the daily tier;
 * `event` FLAGGED means quality fell to low (unverified: UNFLAGGED leaves
 * quality to the daily refresh, which reads the real rating).
 */
export async function phoneNumberQualityUpdate(
    change: FieldChange,
): Promise<void> {
    const v = obj(change.value);
    const patch: Health = {};
    const limit = text(v.current_limit);
    if (limit && /^(TIER_\w+|UNLIMITED)$/.test(limit)) {
        patch.messagingLimit = limit;
    }
    if (text(v.event) === "FLAGGED") patch.quality = "RED";
    if (Object.keys(patch).length === 0) return;
    await updateHealth(change.organizationId, change.channelId, patch);
}

/** `phone_number_name_update`: the display name's review; an approved name becomes the channel's. */
export async function phoneNumberNameUpdate(
    change: FieldChange,
): Promise<void> {
    const v = obj(change.value);
    const decision = text(v.decision);
    if (!decision) return;
    const name = text(v.requested_verified_name);
    await updateHealth(
        change.organizationId,
        change.channelId,
        { nameDecision: decision },
        decision === "APPROVED" && name ? { name } : undefined,
    );
}

/**
 * Meta's account events that mean Saroh no longer reaches the number:
 * Reconnect. Unverified names beside the documented PARTNER_REMOVED.
 */
const REMOVED_EVENTS = new Set([
    "PARTNER_REMOVED",
    "PARTNER_APP_UNINSTALLED",
    "ACCOUNT_DELETED",
    "ACCOUNT_OFFBOARDED",
]);

/** `account_update`: restrictions, bans, Saroh removed from the account. */
export async function accountUpdate(change: FieldChange): Promise<void> {
    const event = text(obj(change.value).event);
    if (!event) return;
    const removed = REMOVED_EVENTS.has(event);
    await updateHealth(
        change.organizationId,
        change.channelId,
        { accountEvent: event, ...(removed ? { removed: true } : {}) },
        removed ? { status: "ATTENTION" } : undefined,
    );
}

/** `account_review_update`: the account's review decision. */
export async function accountReviewUpdate(change: FieldChange): Promise<void> {
    const decision = text(obj(change.value).decision);
    if (!decision) return;
    await updateHealth(change.organizationId, change.channelId, {
        review: decision,
    });
}

/**
 * `account_alerts`: Meta's alerts on the account, kept by type (never the
 * description). Unverified: a payment or billing alert while active reads
 * as "no payment method", the same as the daily refresh finding none.
 */
export async function accountAlerts(change: FieldChange): Promise<void> {
    const v = obj(change.value);
    const type = text(v.alert_type);
    if (!type) return;
    const status = text(v.alert_status);
    const active = status === null || status === "ACTIVE";
    // shortcut: read outside updateHealth's lock, so two alerts applied at
    // the same instant can drop one from the list; the next one or the
    // daily refresh puts payment right. Move into the lock if it bites.
    const row = await prisma.messageChannel.findFirst({
        where: { id: change.channelId, organizationId: change.organizationId },
        select: { health: true },
    });
    const kept = (healthOf(row?.health).alerts ?? []).filter(
        (a) => a.type !== type,
    );
    const alerts = active
        ? [
              ...kept,
              {
                  type,
                  severity: text(v.alert_severity),
                  at: new Date().toISOString(),
              },
          ].slice(-10)
        : kept;
    const billing = /PAYMENT|BILLING|CREDIT_LINE/.test(type);
    await updateHealth(change.organizationId, change.channelId, {
        alerts,
        ...(billing ? { payment: active ? "MISSING" : "OK" } : {}),
    });
}

/**
 * `message_template_status_update` (U3's handler), and a team alert the
 * first time a template is paused or not approved. A replay finds it so
 * already.
 */
export async function templateStatusWithAlert(
    change: FieldChange,
): Promise<void> {
    const v = obj(change.value);
    const metaId =
        text(v.message_template_id) ??
        (typeof v.message_template_id === "number"
            ? String(v.message_template_id)
            : null);
    const name = text(v.message_template_name);
    const language = text(v.message_template_language);
    const where = {
        organizationId: change.organizationId,
        channelId: change.channelId,
        OR: [
            ...(metaId ? [{ metaId }] : []),
            ...(name && language ? [{ name, language }] : []),
        ],
    };
    const before =
        where.OR.length > 0
            ? await prisma.whatsAppTemplate.findFirst({
                  where,
                  select: { id: true, status: true },
              })
            : null;
    await templateStatusUpdate(change);
    if (!before) return;
    const after = await prisma.whatsAppTemplate.findUnique({
        where: { id: before.id },
        select: { status: true, pausedUntil: true, updatedAt: true },
    });
    if (!after || after.status === before.status) return;
    if (after.status === "PAUSED") {
        await enqueueTeamAlert(prisma, change.organizationId, {
            event: "whatsapp",
            about: "template-paused",
            channelId: change.channelId,
            value: before.id,
            since: (after.pausedUntil ?? new Date()).toISOString(),
        });
    } else if (after.status === "REJECTED") {
        await enqueueTeamAlert(prisma, change.organizationId, {
            event: "whatsapp",
            about: "template-rejected",
            channelId: change.channelId,
            value: before.id,
            since: after.updatedAt.toISOString(),
        });
    }
}
