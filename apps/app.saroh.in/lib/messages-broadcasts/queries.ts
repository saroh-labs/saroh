import { z } from "zod";

import { defineRead } from "@/lib/query/define-read";
import type { DomainKey } from "@/lib/query/keys";
import { domainKey } from "@/lib/query/keys";
import type { TemplateComponent } from "@/lib/whatsapp-templates/queries";

/**
 * Messages › Broadcasts (WA4) and Costs (WA7), U6, DEC-259. Client-safe:
 * keys and routes; the services are paired in `access.ts`. Money comes as
 * strings in the WhatsApp account's currency.
 */

export type AudienceKind = "ALL" | "RECENT";
export type BroadcastStatus =
    "DRAFT" | "SCHEDULED" | "SENDING" | "DONE" | "CANCELLED";

/** One blank: the customer's first name, or the same words for everyone. */
export type BlankValue = { field: "first_name" } | { text: string };

export interface BroadcastStats {
    sent: number;
    delivered: number;
    read: number;
    replied: number;
    failed: number;
    queued: number;
    skipped: number;
    /** Reached them, then they said no or tapped Stop on offers. */
    stopped: number;
}

export interface BroadcastRow {
    id: string;
    name: string;
    status: BroadcastStatus;
    audience: { kind: AudienceKind; label: string };
    template: { id: string; name: string };
    scheduledAt: string | null;
    createdAt: string;
    stats: BroadcastStats;
}

export interface Estimate {
    currency: string | null;
    category: string;
    lines: {
        market: string;
        name: string;
        count: number;
        rate: string | null;
        amount: string | null;
    }[];
    tax: { label: string; amount: string | null };
    total: string | null;
    sarohCharge: string;
}

export interface BroadcastDetail extends BroadcastRow {
    variables: Record<string, BlankValue>;
    estimate: Estimate | null;
    skips: { reason: string; count: number }[];
}

export interface BroadcastTemplate {
    id: string;
    name: string;
    language: string;
    category: string;
    components: TemplateComponent[];
    /** "body.1", "header.first_name". */
    slots: string[];
}

export interface BroadcastsView {
    channel: { address: string | null; currency: string | null } | null;
    broadcasts: BroadcastRow[];
    audiences: { kind: AudienceKind; label: string; count: number }[];
    templates: BroadcastTemplate[];
    canChange: boolean;
}

export interface EstimateView {
    audience: { kind: AudienceKind; count: number };
    skipped: { noConsent: number; stopped: number; noPhone: number };
    estimate: Estimate;
    limit: { perDay: number | null; leftToday: number | null };
}

export interface CostsView {
    currency: string | null;
    available: boolean;
    from: string;
    lines: { category: string; volume: number; cost: string }[];
    total: string | null;
}

const id = z
    .string()
    .min(1)
    .max(40)
    .regex(/^[a-zA-Z0-9_-]+$/);

export const broadcastsKeys = (orgId: string): DomainKey =>
    domainKey("messages-broadcasts", orgId);

export const broadcastsRead = defineRead<BroadcastsView>()({
    key: (orgId) => domainKey("messages-broadcasts", orgId, "list"),
    route: { path: "/api/messages/broadcasts", params: {} },
    tier: "records",
});

export const broadcastRead = defineRead<BroadcastDetail>()({
    key: (orgId, ask) =>
        domainKey("messages-broadcasts", orgId, "broadcast", ask.id),
    route: { path: "/api/messages/broadcasts/broadcast", params: { id } },
    tier: "records",
});

export const estimateRead = defineRead<EstimateView>()({
    key: (orgId, ask) =>
        domainKey("messages-broadcasts", orgId, "estimate", ask),
    route: {
        path: "/api/messages/broadcasts/estimate",
        params: { audience: z.enum(["ALL", "RECENT"]), templateId: id },
    },
    tier: "records",
});

export const costsRead = defineRead<CostsView>()({
    key: (orgId) => domainKey("messages-broadcasts", orgId, "costs"),
    route: { path: "/api/messages/costs", params: {} },
    tier: "records",
});
