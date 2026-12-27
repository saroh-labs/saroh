"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { useOrgId } from "@/lib/query/org";

import type { AudienceKind } from "./queries";
import {
    broadcastRead,
    broadcastsKeys,
    broadcastsRead,
    costsRead,
    estimateRead,
} from "./queries";

/** Messages › Broadcasts for the open business (WA4, DEC-259). */
export function useBroadcasts() {
    return useQuery(broadcastsRead.options(useOrgId(), {}));
}

export function useBroadcast(id: string) {
    return useQuery(broadcastRead.options(useOrgId(), { id }));
}

/** Who a list reaches and Meta's charge; waits for a template. */
export function useEstimate(audience: AudienceKind, templateId: string | null) {
    const orgId = useOrgId();
    return useQuery({
        ...estimateRead.options(orgId, {
            audience,
            templateId: templateId ?? "-",
        }),
        enabled: Boolean(templateId),
    });
}

export function useCosts() {
    return useQuery(costsRead.options(useOrgId(), {}));
}

/** After a change: every broadcasts read again. */
export function useBroadcastsChanged(): () => Promise<void> {
    const qc = useQueryClient();
    const orgId = useOrgId();
    return useCallback(
        () => qc.invalidateQueries({ queryKey: broadcastsKeys(orgId) }),
        [qc, orgId],
    );
}
