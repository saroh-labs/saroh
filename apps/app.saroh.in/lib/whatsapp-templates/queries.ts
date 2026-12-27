import { z } from "zod";

import { defineRead } from "@/lib/query/define-read";
import type { DomainKey } from "@/lib/query/keys";
import { domainKey } from "@/lib/query/keys";

/**
 * Messages › Templates' reads (WA3, DEC-306, DEC-259). Client-safe: keys
 * and routes; the services are paired in `access.ts`. `records`:
 * Meta's answers arrive by webhook, so the list reads again on focus.
 */

/** One of Meta's template components, as Meta words them. */
export interface TemplateComponent {
    type: string;
    format?: string;
    text?: string;
    buttons?: {
        type: string;
        text: string;
        url?: string;
        phone_number?: string;
    }[];
    /** Meta's examples, by kind; read with care, it is Meta's JSON. */
    example?: Record<string, unknown>;
}

export interface TemplateRow {
    id: string;
    name: string;
    language: string;
    category: string;
    previousCategory: string | null;
    status: string;
    quality: string | null;
    rejectedReason: string | null;
    pausedUntil: string | null;
    libraryName: string | null;
    components: TemplateComponent[];
    updatedAt: string;
}

export interface TemplateList {
    /** Null: no WhatsApp number connected yet. */
    channel: { address: string | null } | null;
    templates: TemplateRow[];
    /** `comms:manage`: sync, make and delete. */
    canChange: boolean;
}

/** One of Meta's ready-made utility templates. */
export interface LibraryTemplate {
    name: string;
    language: string;
    category: string;
    topic: string | null;
    header: string | null;
    body: string;
    buttons: { type: string; text: string }[];
}

/** What the builder sends; the API checks it against Meta's rules. */
export interface TemplateInput {
    label: string;
    category: "UTILITY" | "MARKETING";
    language: string;
    header?: string;
    body: string;
    footer?: string;
    examples: Record<string, string>;
    buttons: {
        type: "QUICK_REPLY" | "URL" | "PHONE_NUMBER";
        text: string;
        url?: string;
        phone?: string;
    }[];
}

/** Every Templates read of a business: what a change there reads again. */
export const templatesKeys = (orgId: string): DomainKey =>
    domainKey("whatsapp-templates", orgId);

export const templateListRead = defineRead<TemplateList>()({
    key: (orgId) => domainKey("whatsapp-templates", orgId, "list"),
    route: { path: "/api/messages/templates", params: {} },
    tier: "records",
});

const templateId = z
    .string()
    .min(1)
    .max(40)
    .regex(/^[a-zA-Z0-9_-]+$/);

export const templateDetailRead = defineRead<TemplateRow>()({
    key: (orgId, ask) =>
        domainKey("whatsapp-templates", orgId, "template", ask.id),
    route: {
        path: "/api/messages/templates/template",
        params: { id: templateId },
    },
    tier: "records",
});

export type TemplateDetailAsk = Parameters<
    typeof templateDetailRead.options
>[1];

export const templateLibraryRead = defineRead<LibraryTemplate[]>()({
    key: (orgId) => domainKey("whatsapp-templates", orgId, "library"),
    route: { path: "/api/messages/templates/library", params: {} },
    tier: "settings",
});
