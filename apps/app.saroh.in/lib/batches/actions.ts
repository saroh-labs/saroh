"use server";

import { writeAsOrg } from "@/lib/api/assert-active-org";

import {
    changeBatch,
    checkBatch,
    decideJoin,
    makeBatch,
    removeBatch,
    saveBatchSettings,
    savePlanAccess,
    stopOrResume,
    takeOut,
} from "./service";
import type { BatchInput, BatchRules, ClassAccess } from "./types";

/*
 * Batches' writes (DEC-315), each run as the business the tab has open
 * (`writeAsOrg`). The API checks the role on every one.
 */

export async function makeBatchAction(input: BatchInput, orgId: string) {
    return writeAsOrg(orgId, () => makeBatch(input));
}

export async function changeBatchAction(
    input: { id: string; change: BatchInput },
    orgId: string,
) {
    return writeAsOrg(orgId, () => changeBatch(input.id, input.change));
}

export async function checkBatchAction(
    input: {
        serviceId: string;
        days: number[];
        startMinute: number;
        staffId?: string | null;
    },
    orgId: string,
) {
    return writeAsOrg(orgId, () => checkBatch(input));
}

export async function stopBatchAction(
    input: { id: string; to: "stop" | "resume" },
    orgId: string,
) {
    return writeAsOrg(orgId, () => stopOrResume(input.id, input.to));
}

export async function removeBatchAction(input: { id: string }, orgId: string) {
    return writeAsOrg(orgId, () => removeBatch(input.id));
}

export async function decideJoinAction(
    input: { id: string; enrollmentId: string; approve: boolean },
    orgId: string,
) {
    return writeAsOrg(orgId, () =>
        decideJoin(input.id, input.enrollmentId, input.approve),
    );
}

export async function takeOutAction(
    input: { id: string; enrollmentId: string },
    orgId: string,
) {
    return writeAsOrg(orgId, () => takeOut(input.id, input.enrollmentId));
}

export async function saveBatchSettingsAction(
    change: Partial<BatchRules>,
    orgId: string,
) {
    return writeAsOrg(orgId, () => saveBatchSettings(change));
}

export async function savePlanAccessAction(
    input: {
        planId: string;
        access: ClassAccess;
        serviceIds: string[];
        batchIds: string[];
    },
    orgId: string,
) {
    const { planId, ...rest } = input;
    return writeAsOrg(orgId, () => savePlanAccess(planId, rest));
}
