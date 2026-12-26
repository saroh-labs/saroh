import { defineRead } from "@/lib/query/define-read";
import type { DomainKey } from "@/lib/query/keys";
import { domainKey } from "@/lib/query/keys";
import type { TemplateComponent } from "@/lib/whatsapp-templates/queries";

/**
 * Messages › Automatic messages' read (WA5, U7, DEC-259). Client-safe: key
 * and route; the service is paired in `access.ts`.
 */

export interface AutomaticDetail {
    key: string;
    label: string;
    example: string;
}

export interface AutomaticRow {
    key: string;
    label: string;
    goesWhen: string;
    /** As Emails has it; changed there. */
    email: { alwaysOn: boolean; on: boolean };
    /** Null: never turned on for WhatsApp. */
    whatsapp: {
        enabled: boolean;
        template: {
            id: string;
            name: string;
            status: string;
            pausedUntil: string | null;
        };
        variableMap: Record<string, string>;
    } | null;
    details: AutomaticDetail[];
    /** Saroh's own template for the row, sent to Meta when turned on (DEC-314). */
    suggested?: { name: string; body: string; replies: string[] } | null;
}

export interface ChoosableTemplate {
    id: string;
    name: string;
    language: string;
    components: TemplateComponent[];
    /** Its blanks: "body.1", "header.first_name". */
    slots: string[];
}

export interface AutomaticView {
    /** Null: no WhatsApp number connected. */
    channel: { address: string | null } | null;
    email: { connected: boolean; provider: string | null };
    groups: { label: string; rows: AutomaticRow[] }[];
    templates: ChoosableTemplate[];
    canChange: boolean;
}

export const automaticKeys = (orgId: string): DomainKey =>
    domainKey("messages-automatic", orgId);

export const automaticRead = defineRead<AutomaticView>()({
    key: (orgId) => domainKey("messages-automatic", orgId, "list"),
    route: { path: "/api/messages/automatic", params: {} },
    tier: "settings",
});
