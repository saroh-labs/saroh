import "server-only";

import type { ServerRead } from "@/lib/query/route";

import { listMembers } from "./members";
import type { OwnerName } from "./owner-name";
import { ownerFirstName } from "./owner-name";
import { ownerNameRead } from "./queries";

type NoAsk = Parameters<typeof ownerNameRead.options>[1];

/** Anyone in the business may read who to ask; a refused roster says no name. */
export const ownerNameServer: ServerRead<NoAsk, OwnerName> = {
    read: ownerNameRead,
    service: async () => ({
        firstName: ownerFirstName(await listMembers().catch(() => [])),
    }),
};
