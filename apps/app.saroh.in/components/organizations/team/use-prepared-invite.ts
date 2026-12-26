"use client";

import { showInfo } from "@saroh/ui/toast";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { readPreparedInvite } from "@/lib/organizations/member-actions";
import { useOrgIdOrNull } from "@/lib/query/org";

/** Team's address for an AI app's invite: `/settings/people?invite=<draftId>`. */
export const INVITE_PARAM = "invite";

/** The business the draft was made in, beside it in the link. */
export const BUSINESS_PARAM = "business";

export const NOT_WAITING = "That invite isn't waiting any more.";
export const NOT_YOUR_ROLE = "Only an owner or admin can send this invite.";
export const OTHER_BUSINESS =
    "This invite is for another of your businesses. Switch to it at the top, then open the link again.";

/** A team invite Claude or ChatGPT prepared, for the invite sheet to start from. */
export interface PreparedInvite {
    draftId: string;
    email: string;
    role: string;
    appName: string | null;
}

/**
 * An AI app's invite opened from its card (owner, 22 Dec): reads the draft
 * named in `?invite=` once, takes it out of the address, and opens the
 * invite sheet filled in. Only Send invite in the sheet sends it.
 *
 * The sheet opens only on a draft that was read: a link for another
 * business, a role that can't send it, or a draft no longer waiting says
 * so and opens nothing, so an email is never typed into the wrong business.
 */
export function usePreparedInvite(
    enabled: boolean,
    open: () => void,
): [PreparedInvite | null, () => void] {
    const params = useSearchParams();
    const draftId = params.get(INVITE_PARAM);
    const business = params.get(BUSINESS_PARAM);
    const orgId = useOrgIdOrNull();
    const [prepared, setPrepared] = useState<PreparedInvite | null>(null);
    // Once per id: taking it out of the address renders this again.
    const taken = useRef<string | null>(null);
    useEffect(() => {
        if (!draftId || !orgId || taken.current === draftId) return;
        taken.current = draftId;
        // Another business is open: the link stays, to open again there.
        if (business && business !== orgId) {
            showInfo(OTHER_BUSINESS);
            return;
        }
        const url = new URL(window.location.href);
        url.searchParams.delete(INVITE_PARAM);
        url.searchParams.delete(BUSINESS_PARAM);
        window.history.replaceState(null, "", url);
        if (!enabled) {
            showInfo(NOT_YOUR_ROLE);
            return;
        }
        void readPreparedInvite(draftId, orgId)
            .catch(() => null)
            .then((found) => {
                if (found === "role") showInfo(NOT_YOUR_ROLE);
                else if (!found) showInfo(NOT_WAITING);
                else {
                    setPrepared({ draftId, ...found });
                    open();
                }
            });
    }, [draftId, business, enabled, orgId, open]);
    return [prepared, () => setPrepared(null)];
}
