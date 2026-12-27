"use client";

import { useQuery } from "@tanstack/react-query";

import { bookingsKeys } from "@/lib/bookings/queries";
import { useOrgId } from "@/lib/query/org";
import { useActionMutation } from "@/lib/query/use-action-mutation";
import { subscriptionsKeys } from "@/lib/subscriptions/queries";

import {
    changeBatchAction,
    checkBatchAction,
    decideJoinAction,
    makeBatchAction,
    removeBatchAction,
    saveBatchSettingsAction,
    savePlanAccessAction,
    stopBatchAction,
    takeOutAction,
} from "./actions";
import {
    batchesKeys,
    batchesRead,
    batchRead,
    batchSettingsRead,
    planAccessRead,
} from "./queries";

export function useBatches() {
    return useQuery(batchesRead.options(useOrgId(), {}));
}

export function useBatch(batchId: string | null) {
    return useQuery({
        ...batchRead.options(useOrgId(), { batchId: batchId ?? "" }),
        enabled: !!batchId,
    });
}

export function useBatchSettings() {
    return useQuery(batchSettingsRead.options(useOrgId(), {}));
}

export function usePlanAccess(planId: string) {
    return useQuery(planAccessRead.options(useOrgId(), { planId }));
}

/** A batch changes the list, the diary (its times) and memberships. */
function useBatchKeys() {
    const orgId = useOrgId();
    return [batchesKeys(orgId), bookingsKeys(orgId), subscriptionsKeys(orgId)];
}

export const useMakeBatch = () =>
    useActionMutation(makeBatchAction, { invalidates: useBatchKeys() });
export const useChangeBatch = () =>
    useActionMutation(changeBatchAction, { invalidates: useBatchKeys() });
export const useStopBatch = () =>
    useActionMutation(stopBatchAction, { invalidates: useBatchKeys() });
export const useRemoveBatch = () =>
    useActionMutation(removeBatchAction, { invalidates: useBatchKeys() });
export const useDecideJoin = () =>
    useActionMutation(decideJoinAction, { invalidates: useBatchKeys() });
export const useTakeOut = () =>
    useActionMutation(takeOutAction, { invalidates: useBatchKeys() });
export const useCheckBatch = () =>
    useActionMutation(checkBatchAction, { invalidates: [] });
export const useSaveBatchSettings = () =>
    useActionMutation(saveBatchSettingsAction, { invalidates: useBatchKeys() });
export const useSavePlanAccess = () =>
    useActionMutation(savePlanAccessAction, { invalidates: useBatchKeys() });
