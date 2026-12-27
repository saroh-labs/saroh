import "server-only";

import { getJson, mutate, orgBase } from "@/lib/api/http";

import type { MemberAccountChange, MemberAccountView } from "./queries";

/** Website › Member account (DEC-316): reads `site:read`, changes `site:update`. */
const PATH = "/member-account";

export async function readMemberAccount(): Promise<MemberAccountView | null> {
    const base = await orgBase();
    return base ? getJson<MemberAccountView>(`${base}${PATH}`) : null;
}

export const saveMemberAccountApi = (change: MemberAccountChange) =>
    mutate<MemberAccountView>(
        PATH,
        "PATCH",
        change,
        "Couldn't save. Check your connection and try again.",
    );
