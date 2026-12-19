import type { Prisma } from "@saroh/database";

import { appIdle, healthOf } from "../messages/health/health";
import { noticeOf } from "./notice-target";
import type { TeamAlertPayload, WordedAlert } from "./team-alerts";

/**
 * Messages telling the business its WhatsApp lost something Meta can take
 * away (WA15, DEC-306, U9). Queued by the health webhooks and the daily
 * refresh (`messages/health/health.ts`) only on the change that made it, and
 * claimed by its key, so each is told once. Still standing when told: the
 * channel's health (or the template) is still what made it.
 *
 * Fixed words in the email; a template's name, which the business wrote,
 * only in the bell.
 */

export const WHATSAPP_NOTIFICATION_TYPE = "whatsapp.attention";

type Tx = Prisma.TransactionClient;
type WhatsAppAlert = Extract<TeamAlertPayload, { event: "whatsapp" }>;

export const WHATSAPP_ABOUT: ReadonlySet<string> = new Set<
    WhatsAppAlert["about"]
>([
    "template-paused",
    "template-rejected",
    "quality",
    "limit",
    "limit-reached",
    "payment",
    "inactive",
]);

const PATH = "/messages/channels/whatsapp/health";

const QUALITY: Record<string, string> = {
    GREEN: "High",
    YELLOW: "Medium",
    RED: "Low",
};

function limitWords(tier: string): string {
    if (tier === "UNLIMITED") return "no daily limit";
    const m = /^TIER_(\d+)(K?)$/.exec(tier);
    return m ? `${m[1]}${m[2] ? ",000" : ""} new people a day` : "a new limit";
}

export async function wordWhatsApp(
    tx: Tx,
    organizationId: string,
    p: WhatsAppAlert,
    now: Date = new Date(),
): Promise<WordedAlert | null> {
    const channel = await tx.messageChannel.findFirst({
        where: { id: p.channelId, organizationId, kind: "WHATSAPP" },
        select: { status: true, health: true, coexistence: true },
    });
    if (!channel || channel.status === "DISCONNECTED") return null;
    const h = healthOf(channel.health);
    let words: { heading: string; body: string } | null = null;
    let bell: { title: string; body: string } | null = null;
    let path = PATH;
    let cta = "Open WhatsApp";
    switch (p.about) {
        case "template-paused": {
            const t = await tx.whatsAppTemplate.findFirst({
                where: { id: p.value, organizationId, status: "PAUSED" },
                select: { name: true },
            });
            if (!t) return null;
            words = {
                heading: "WhatsApp paused a template",
                body: "Customers marked it as spam more than usual, so WhatsApp paused it. Automatic messages that use it go by email until you edit it and send it for approval again.",
            };
            bell = {
                title: `WhatsApp paused your template "${t.name}"`,
                body: words.body,
            };
            break;
        }
        case "template-rejected": {
            const t = await tx.whatsAppTemplate.findFirst({
                where: { id: p.value, organizationId, status: "REJECTED" },
                select: { name: true },
            });
            if (!t) return null;
            words = {
                heading: "WhatsApp didn't approve a template",
                body: "Messages that use it can't go on WhatsApp yet. Edit the words and send it for approval again.",
            };
            bell = {
                title: `Your template "${t.name}" wasn't approved`,
                body: words.body,
            };
            path = `/messages/templates/${encodeURIComponent(p.value)}`;
            cta = "Edit template";
            break;
        }
        case "limit-reached": {
            const b = await tx.broadcast.findFirst({
                where: { id: p.value, organizationId, status: "SENDING" },
                select: { id: true },
            });
            if (!b) return null;
            words = {
                heading: "Your broadcast is waiting for WhatsApp's daily limit",
                body: `WhatsApp lets you start chats with ${h.messagingLimit ? limitWords(h.messagingLimit) : "a set number of new people a day"}. The rest of your broadcast goes on its own as room opens. Replies still go.`,
            };
            path = "/messages/broadcasts";
            cta = "See broadcasts";
            break;
        }
        case "quality":
            if (h.quality !== p.value) return null;
            words = {
                heading: `WhatsApp quality dropped to ${QUALITY[p.value] ?? "lower"}`,
                body:
                    p.value === "RED"
                        ? "Too many people blocked or reported your messages. Broadcasts pause until it rises. Replies still go."
                        : "More people than usual blocked or reported your messages. Send offers only to people who asked for them.",
            };
            break;
        case "limit":
            if (h.messagingLimit !== p.value) return null;
            words = {
                heading: "Your WhatsApp daily limit changed",
                body: `You can now start chats with ${limitWords(p.value)}. Broadcasts go at that pace on their own.`,
            };
            break;
        case "payment":
            if (h.payment !== "MISSING") return null;
            words = {
                heading: "No payment method at Meta",
                body: "Replies are free, but templates and broadcasts stop until a card is added to your WhatsApp account in Meta.",
            };
            break;
        case "inactive":
            if (
                h.appOpenedAt !== p.value ||
                !appIdle(h, channel.coexistence, now)
            ) {
                return null;
            }
            words = {
                heading: "Open the WhatsApp Business app",
                body: "It wasn't opened on your phone for 14 days, so WhatsApp disconnects Saroh. Open the app on your phone, then Reconnect in Messages.",
            };
            break;
    }
    return {
        event: "whatsapp",
        eventKey: `team:wa-${p.about}:${p.channelId}:${p.value}:${p.about === "inactive" ? "" : p.since}`,
        notificationId: null,
        ...noticeOf(WHATSAPP_NOTIFICATION_TYPE, {}),
        title: bell?.title ?? words.heading,
        body: bell?.body ?? words.body,
        mail: words,
        path,
        cta,
        skipUserId: null,
    };
}
