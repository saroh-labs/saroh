"use client";

import { Notice } from "@saroh/ui/notice";
import { useQuery } from "@tanstack/react-query";
import { Lock } from "lucide-react";

import { ownerNameRead } from "@/lib/organizations/owner-name";
import { useOrgId } from "@/lib/query/org";

/**
 * The one line Staff read at the top of a settings screen they can't
 * change (the gyms boards): the lock, why, and the owner to ask by name.
 * `ask` is said after "Ask <name>" ("if something should change").
 */
export function ReadOnlyNote({
    why,
    ask = "if something should change.",
}: {
    why: string;
    ask?: string;
}) {
    const owner = useQuery(ownerNameRead.options(useOrgId(), {})).data;
    const who = owner?.firstName ?? "the owner";
    return (
        <Notice
            tone="neutral"
            icon={<Lock aria-hidden />}
            data-ph-unmask=""
            data-read-only=""
        >
            {why} Ask {who} {ask}
        </Notice>
    );
}
