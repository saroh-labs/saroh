import { defineRead } from "@/lib/query/define-read";
import { domainKey } from "@/lib/query/keys";

import type { OwnerName } from "./owner-name";

/** Who a read-only screen tells Staff to ask (`owner-name.ts`). */
export const ownerNameRead = defineRead<OwnerName>()({
    key: (orgId) => domainKey("team", orgId, "owner-name"),
    route: { path: "/api/settings/owner", params: {} },
    tier: "settings",
});
