"use client";

import type { ReactNode } from "react";
import { createContext, useContext } from "react";

import type { MemberBatches } from "../batches/model";

/**
 * A signed-in member given to a page instead of read (a template render's
 * `?signed=1`, `SiteFixtures.member`): the classes their membership or
 * pack pays for, and their standing in the batches. A live site reads
 * both with the visitor's session and never passes one; nothing here
 * calls the network or signs anybody in.
 */
export interface SampleMember {
    /** By class (service id): what pays for it. */
    paid: Record<string, "MEMBERSHIP" | "PACK">;
    batches: MemberBatches;
}

const SampleMemberContext = createContext<SampleMember | null>(null);

export function SampleMemberScope({
    member,
    children,
}: {
    member: SampleMember;
    children: ReactNode;
}) {
    return (
        <SampleMemberContext.Provider value={member}>
            {children}
        </SampleMemberContext.Provider>
    );
}

/** The given member, or null: the page reads its own. */
export const useSampleMember = () => useContext(SampleMemberContext);
