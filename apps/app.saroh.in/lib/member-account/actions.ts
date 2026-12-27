"use server";

import { writeAsOrg } from "@/lib/api/assert-active-org";

import type { MemberAccountChange } from "./queries";
import { saveMemberAccountApi } from "./service";

/**
 * One switch on Website › Member account (DEC-316), with the tab's
 * business last (DEC-259). Thin: the API decides who may (`site:update`).
 */
export async function saveMemberAccount(
    change: MemberAccountChange,
    orgId: string,
) {
    return writeAsOrg(orgId, () => saveMemberAccountApi(change));
}
