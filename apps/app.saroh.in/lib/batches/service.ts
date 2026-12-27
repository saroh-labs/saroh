import type { CrmResult } from "@/lib/api/http";
import { destroy, getJson, mutate, orgBase } from "@/lib/api/http";

import type {
    BatchCheck,
    BatchDetail,
    BatchesView,
    BatchInput,
    BatchRow,
    BatchRules,
    BatchSettingsView,
    ClassAccess,
    PlanAccessView,
} from "./types";

/*
 * Batches' API calls (DEC-315), server-only through `apiFetch`.
 */

const SAVE_FAILED = "Couldn't save. Check your connection and try again.";

async function read<T>(path: string): Promise<T | null> {
    const base = await orgBase();
    if (!base) return null;
    return getJson<T>(`${base}/batches${path}`);
}

export const readBatches = () => read<BatchesView>("");
export const readBatch = (id: string) =>
    read<BatchDetail>(`/${encodeURIComponent(id)}`);
export const readBatchSettings = () => read<BatchSettingsView>("/settings");
export const readPlanAccess = (planId: string) =>
    read<PlanAccessView>(`/plans/${encodeURIComponent(planId)}`);

export function makeBatch(input: BatchInput): Promise<CrmResult<BatchRow>> {
    return mutate<BatchRow>(
        "/batches",
        "POST",
        input,
        "Couldn't make the batch. Check your connection and try again.",
    );
}

export function changeBatch(
    id: string,
    input: BatchInput,
): Promise<CrmResult<BatchRow>> {
    return mutate<BatchRow>(
        `/batches/${encodeURIComponent(id)}`,
        "PATCH",
        input,
        SAVE_FAILED,
    );
}

export function checkBatch(input: {
    serviceId: string;
    days: number[];
    startMinute: number;
    staffId?: string | null;
}): Promise<CrmResult<BatchCheck>> {
    return mutate<BatchCheck>("/batches/check", "POST", input, SAVE_FAILED);
}

export function stopOrResume(
    id: string,
    to: "stop" | "resume",
): Promise<CrmResult<BatchRow>> {
    return mutate<BatchRow>(
        `/batches/${encodeURIComponent(id)}/${to}`,
        "POST",
        {},
        "Couldn't change the batch. Check your connection and try again.",
    );
}

export function removeBatch(id: string): Promise<CrmResult<unknown>> {
    return destroy(`/batches/${encodeURIComponent(id)}`, SAVE_FAILED);
}

export function decideJoin(
    id: string,
    enrollmentId: string,
    approve: boolean,
): Promise<CrmResult<unknown>> {
    return mutate(
        `/batches/${encodeURIComponent(id)}/enrollments/${encodeURIComponent(enrollmentId)}/decide`,
        "POST",
        { approve },
        SAVE_FAILED,
    );
}

export function takeOut(
    id: string,
    enrollmentId: string,
): Promise<CrmResult<unknown>> {
    return mutate(
        `/batches/${encodeURIComponent(id)}/enrollments/${encodeURIComponent(enrollmentId)}/take-out`,
        "POST",
        {},
        "Couldn't take them out. Check your connection and try again.",
    );
}

export function saveBatchSettings(
    change: Partial<BatchRules>,
): Promise<CrmResult<BatchSettingsView>> {
    return mutate<BatchSettingsView>(
        "/batches/settings",
        "PATCH",
        change,
        SAVE_FAILED,
    );
}

export function savePlanAccess(
    planId: string,
    input: { access: ClassAccess; serviceIds: string[]; batchIds: string[] },
): Promise<CrmResult<PlanAccessView>> {
    return mutate<PlanAccessView>(
        `/batches/plans/${encodeURIComponent(planId)}`,
        "PATCH",
        input,
        SAVE_FAILED,
    );
}
