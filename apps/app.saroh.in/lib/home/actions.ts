"use server";

import { writeAsOrg } from "@/lib/api/assert-active-org";
import type { ApiFailure } from "@/lib/api/failure";

import type { DoneInput } from "./writes";
import {
    readPriceReply as readPriceReplyApi,
    recordDone as recordDoneApi,
    removeDone as removeDoneApi,
    snoozeNeed as snoozeNeedApi,
    unsnoozeNeed as unsnoozeNeedApi,
} from "./writes";

/**
 * Server Actions for Home's own writes (DEC-307). Thin wrappers: the API
 * resolves the caller and re-checks every action's own role.
 */

function asOrg<R>(
    write: () => Promise<R>,
    orgId?: string,
): Promise<R | ApiFailure> {
    return orgId ? writeAsOrg(orgId, write) : write();
}

export async function snoozeNeed(needId: string, orgId?: string) {
    return asOrg(() => snoozeNeedApi(needId), orgId);
}

export async function unsnoozeNeed(needId: string, orgId?: string) {
    return asOrg(() => unsnoozeNeedApi(needId), orgId);
}

export async function recordDone(input: DoneInput, orgId?: string) {
    return asOrg(() => recordDoneApi(input), orgId);
}

export async function removeDone(id: string, orgId?: string) {
    return asOrg(() => removeDoneApi(id), orgId);
}

export async function readPriceReply(contactId: string, orgId?: string) {
    return asOrg(() => readPriceReplyApi(contactId), orgId);
}
