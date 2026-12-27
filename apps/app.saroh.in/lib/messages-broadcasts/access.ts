import "server-only";

import { permits } from "@/lib/organizations/permits";
import { activeOrganizationOnce } from "@/lib/organizations/service";
import type { ServerRead } from "@/lib/query/route";

import type {
    BroadcastDetail,
    BroadcastsView,
    CostsView,
    EstimateView,
} from "./queries";
import {
    broadcastRead,
    broadcastsRead,
    costsRead,
    estimateRead,
} from "./queries";
import {
    readBroadcast,
    readBroadcasts,
    readCosts,
    readEstimate,
} from "./service";

/** Who may read broadcasts and costs: `message:read`, as the API asks. */
export async function mayReadBroadcasts(): Promise<boolean> {
    return permits(await activeOrganizationOnce(), "message:read");
}

type Ask<R extends { options: (...a: never[]) => unknown }> = Parameters<
    R["options"]
>[1];

export const broadcastsServer: ServerRead<
    Ask<typeof broadcastsRead>,
    BroadcastsView
> = { read: broadcastsRead, service: readBroadcasts };

export const broadcastServer: ServerRead<
    Ask<typeof broadcastRead>,
    BroadcastDetail
> = { read: broadcastRead, service: ({ id }) => readBroadcast(id) };

export const estimateServer: ServerRead<
    Ask<typeof estimateRead>,
    EstimateView
> = { read: estimateRead, service: readEstimate };

export const costsServer: ServerRead<Ask<typeof costsRead>, CostsView> = {
    read: costsRead,
    service: readCosts,
};
