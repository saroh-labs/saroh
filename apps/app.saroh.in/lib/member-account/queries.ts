import { defineRead } from "@/lib/query/define-read";
import type { DomainKey } from "@/lib/query/keys";
import { domainKey } from "@/lib/query/keys";

/**
 * Website › Member account's read (DEC-312, DEC-316, DEC-259): what members
 * see in their account on the business's site. Client-safe: key and route;
 * the service is paired in `access.ts`.
 */

export interface MemberAccountShows {
    membership: boolean;
    visits: boolean;
    packs: boolean;
    invoices: boolean;
    payOnline: boolean;
}

export interface MemberAccountView {
    settings: MemberAccountShows;
    recommended: MemberAccountShows;
    /** Owner and Admin (`site:update`); anyone else reads. */
    canChange: boolean;
    paymentsConnected: boolean;
    business: string;
}

export type MemberAccountChange = Partial<MemberAccountShows>;

export const memberAccountKeys = (orgId: string): DomainKey =>
    domainKey("member-account", orgId);

export const memberAccountRead = defineRead<MemberAccountView>()({
    key: (orgId) => domainKey("member-account", orgId, "view"),
    route: { path: "/api/member-account", params: {} },
    tier: "settings",
});
