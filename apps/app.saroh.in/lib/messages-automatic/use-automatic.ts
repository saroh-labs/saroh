"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { useOrgId } from "@/lib/query/org";

import { automaticKeys, automaticRead } from "./queries";

/** Messages › Automatic messages, for the open business (WA5, DEC-259). */
export function useAutomatic() {
    return useQuery(automaticRead.options(useOrgId(), {}));
}

/** After a switch landed: the list again. */
export function useAutomaticSaved(): () => Promise<void> {
    const qc = useQueryClient();
    const orgId = useOrgId();
    return useCallback(
        () => qc.invalidateQueries({ queryKey: automaticKeys(orgId) }),
        [qc, orgId],
    );
}
