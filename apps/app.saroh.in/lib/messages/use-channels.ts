"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { useOrgId } from "@/lib/query/org";

import { messagesChannelsRead, whatsAppHealthRead } from "./queries";

/** Messages › Channels, for the open business (DEC-259). */
export function useMessagesChannels() {
    return useQuery(messagesChannelsRead.options(useOrgId(), {}));
}

/** WA15: the WhatsApp number's health, for the open business. */
export function useWhatsAppHealth() {
    return useQuery(whatsAppHealthRead.options(useOrgId(), {}));
}

/** After a connect or a disconnect landed: the channels read again. */
export function useChannelsSaved(): () => Promise<void> {
    const qc = useQueryClient();
    const orgId = useOrgId();
    return useCallback(
        () =>
            qc.invalidateQueries({
                queryKey: messagesChannelsRead.key(orgId, {}),
            }),
        [qc, orgId],
    );
}
