"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { useOrgId } from "@/lib/query/org";

import type { MemberAccountView } from "./queries";
import { memberAccountRead } from "./queries";

/** Website › Member account, for the open business (DEC-316, DEC-259). */
export function useMemberAccount() {
    return useQuery(memberAccountRead.options(useOrgId(), {}));
}

/** Put a view the save answered with, or a change before it lands. */
export function useMemberAccountPut(): (view: MemberAccountView) => void {
    const qc = useQueryClient();
    const orgId = useOrgId();
    return useCallback(
        (view) =>
            qc.setQueryData(
                memberAccountRead.options(orgId, {}).queryKey,
                view,
            ),
        [qc, orgId],
    );
}
