import "server-only";

import { permits } from "@/lib/organizations/permits";
import { activeOrganizationOnce } from "@/lib/organizations/service";
import type { ServerRead } from "@/lib/query/route";

import type { MemberAccountView } from "./queries";
import { memberAccountRead } from "./queries";
import { readMemberAccount } from "./service";

/** Who may read Website › Member account: the business's team (DEC-316). */
export async function mayReadMemberAccount(): Promise<boolean> {
    return permits(await activeOrganizationOnce(), "contact:read");
}

type NoAsk = Parameters<typeof memberAccountRead.options>[1];

export const memberAccountServer: ServerRead<NoAsk, MemberAccountView> = {
    read: memberAccountRead,
    service: readMemberAccount,
};
