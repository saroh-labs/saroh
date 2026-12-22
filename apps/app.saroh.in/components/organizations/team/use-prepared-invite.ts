"use client";

import { showInfo } from "@saroh/ui/toast";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { readPreparedInvite } from "@/lib/organizations/member-actions";
import { useOrgIdOrNull } from "@/lib/query/org";

/** Team's address for an AI app's invite: `/settings/people?invite=<draftId>`. */
export const INVITE_PARAM = "invite";

export const NOT_WAITING = "That invite isn't waiting any more.";

/** A team invite Claude or ChatGPT prepared, for the invite sheet to start from. */
export interface PreparedInvite {
    draftId: string;
    email: string;
    role: string;
    appName: string | null;
}

/**
 * An AI app's invite opened from its card (owner, 22 Dec): reads the draft
 * named in `?invite=` once, takes the id out of the address, and opens the
 * invite sheet, filled in when the draft is still waiting, empty with a
 * notice when it isn't. Only Send invite in the sheet sends it.
 */
export function usePreparedInvite(
    enabled: boolean,
    open: () => void,
): [PreparedInvite | null, () => void] {
    const draftId = useSearchParams().get(INVITE_PARAM);
    const orgId = useOrgIdOrNull();
    const [prepared, setPrepared] = useState<PreparedInvite | null>(null);
    // Once per id: taking it out of the address renders this again.
    const taken = useRef<string | null>(null);
    useEffect(() => {
        if (!draftId || !orgId || !enabled || taken.current === draftId)
            return;
        taken.current = draftId;
        const url = new URL(window.location.href);
        url.searchParams.delete(INVITE_PARAM);
        window.history.replaceState(window.history.state, "", url);
        void readPreparedInvite(draftId, orgId)
            .catch(() => null)
            .then((found) => {
                if (found) setPrepared({ draftId, ...found });
                else showInfo(NOT_WAITING);
                open();
            });
    }, [draftId, enabled, orgId, open]);
    return [prepared, () => setPrepared(null)];
}
