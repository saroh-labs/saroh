import { z } from "zod";

import { defineRead } from "@/lib/query/define-read";
import type { DomainKey } from "@/lib/query/keys";
import { domainKey } from "@/lib/query/keys";

import type {
    BatchDetail,
    BatchesView,
    BatchSettingsView,
    PlanAccessView,
} from "./types";

/**
 * Batches' reads (DEC-259, DEC-315). One domain: a change to a batch shows
 * in the list, its sheet and the settings. Client-safe; the services are
 * paired in `access.ts`.
 */
export const batchesKeys = (orgId: string): DomainKey =>
    domainKey("batches", orgId);

const ID = z.string().regex(/^[\w-]{1,64}$/);

export const batchesRead = defineRead<BatchesView>()({
    key: (orgId) => domainKey("batches", orgId, "list"),
    route: { path: "/api/batches", params: {} },
    tier: "records",
});

export const batchRead = defineRead<BatchDetail>()({
    key: (orgId, { batchId }) => domainKey("batches", orgId, "one", batchId),
    route: { path: "/api/batches/[batchId]", params: { batchId: ID } },
    tier: "records",
});

export const batchSettingsRead = defineRead<BatchSettingsView>()({
    key: (orgId) => domainKey("batches", orgId, "settings"),
    route: { path: "/api/batches/settings", params: {} },
    tier: "settings",
});

export const planAccessRead = defineRead<PlanAccessView>()({
    key: (orgId, { planId }) => domainKey("batches", orgId, "plan", planId),
    route: { path: "/api/batches/plans/[planId]", params: { planId: ID } },
    tier: "settings",
});
