import "server-only";

import { mayReadBookingsList } from "@/lib/bookings/access";
import type { ServerRead } from "@/lib/query/route";

import {
    batchesRead,
    batchRead,
    batchSettingsRead,
    planAccessRead,
} from "./queries";
import {
    readBatch,
    readBatches,
    readBatchSettings,
    readPlanAccess,
} from "./service";

/** Batches are part of Bookings: the same gate. */
export const mayReadBatches = mayReadBookingsList;

type Ask<R extends { options: (...a: never[]) => unknown }> = Parameters<
    R["options"]
>[1];

export const batchesServer: ServerRead<
    Ask<typeof batchesRead>,
    NonNullable<Awaited<ReturnType<typeof readBatches>>>
> = { read: batchesRead, service: readBatches };

export const batchServer: ServerRead<
    Ask<typeof batchRead>,
    NonNullable<Awaited<ReturnType<typeof readBatch>>>
> = { read: batchRead, service: ({ batchId }) => readBatch(batchId) };

export const batchSettingsServer: ServerRead<
    Ask<typeof batchSettingsRead>,
    NonNullable<Awaited<ReturnType<typeof readBatchSettings>>>
> = { read: batchSettingsRead, service: readBatchSettings };

export const planAccessServer: ServerRead<
    Ask<typeof planAccessRead>,
    NonNullable<Awaited<ReturnType<typeof readPlanAccess>>>
> = { read: planAccessRead, service: ({ planId }) => readPlanAccess(planId) };
