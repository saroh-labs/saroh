"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { useOrgId } from "@/lib/query/org";

import {
    messagesSettingsKeys,
    messagesSettingsRead,
    optInRead,
    quickRepliesRead,
} from "@/lib/messages-settings/queries";

/** Messages › Settings, for the open business (DEC-259, DEC-306). */
export function useQuickReplies() {
    return useQuery(quickRepliesRead.options(useOrgId(), {}));
}

export function useMessagesSettings() {
    return useQuery(messagesSettingsRead.options(useOrgId(), {}));
}

export function useOptIn() {
    return useQuery(optInRead.options(useOrgId(), {}));
}

/** After a save in Messages › Settings landed: its reads again. */
export function useMessagesSettingsSaved(): () => Promise<void> {
    const qc = useQueryClient();
    const orgId = useOrgId();
    return useCallback(
        () => qc.invalidateQueries({ queryKey: messagesSettingsKeys(orgId) }),
        [qc, orgId],
    );
}
