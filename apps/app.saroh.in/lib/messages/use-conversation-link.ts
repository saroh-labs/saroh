"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { customersKeys } from "@/lib/customers/queries";
import { useOrgId } from "@/lib/query/org";

import { linkSuggestionsRead, messagesKeys } from "./queries";

/** Who a chat may be (WA17); read only while the sheet is open. */
export function useLinkSuggestions(id: string, enabled: boolean) {
    return useQuery({
        ...linkSuggestionsRead.options(useOrgId(), { id }),
        enabled,
    });
}

/** After a link or unlink: Messages and Customers read again. */
export function useConversationLinked(): () => Promise<void> {
    const qc = useQueryClient();
    const orgId = useOrgId();
    return useCallback(async () => {
        await Promise.all([
            qc.invalidateQueries({ queryKey: messagesKeys(orgId) }),
            qc.invalidateQueries({
                queryKey: customersKeys(orgId),
                refetchType: "none",
            }),
        ]);
    }, [qc, orgId]);
}
