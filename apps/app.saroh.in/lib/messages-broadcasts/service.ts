import "server-only";

import type { CrmResult } from "@/lib/api/http";
import { destroy, getJson, mutate, orgBase } from "@/lib/api/http";

import type {
    AudienceKind,
    BlankValue,
    BroadcastDetail,
    BroadcastsView,
    CostsView,
    EstimateView,
} from "./queries";

/** The Broadcasts API (WA4, WA7): reads `message:read`, changes `comms:manage`. */
const PATH = "/inbox/broadcasts";

async function read<T>(path: string): Promise<T | null> {
    const base = await orgBase();
    return base ? getJson<T>(`${base}${path}`) : null;
}

export const readBroadcasts = () => read<BroadcastsView>(PATH);
export const readBroadcast = (id: string) =>
    read<BroadcastDetail>(`${PATH}/${encodeURIComponent(id)}`);
export const readEstimate = (ask: {
    audience: AudienceKind;
    templateId: string;
}) =>
    read<EstimateView>(
        `${PATH}/estimate?${new URLSearchParams(ask).toString()}`,
    );
export const readCosts = () => read<CostsView>("/inbox/costs");

export interface BroadcastInput {
    name: string;
    templateId: string;
    audience: AudienceKind;
    variables: Partial<Record<string, BlankValue>>;
}

const FALLBACK = "Couldn't save that. Try again.";

export const createBroadcastApi = (input: BroadcastInput) =>
    mutate<BroadcastDetail>(PATH, "POST", input, FALLBACK);

export const updateBroadcastApi = (id: string, input: BroadcastInput) =>
    mutate<BroadcastDetail>(
        `${PATH}/${encodeURIComponent(id)}`,
        "PUT",
        input,
        FALLBACK,
    );

export const sendBroadcastApi = (id: string, at: string | null) =>
    mutate<BroadcastDetail>(
        `${PATH}/${encodeURIComponent(id)}/send`,
        "POST",
        at ? { at } : {},
        "Couldn't send that. Try again.",
    );

export const sendBroadcastTestApi = (id: string) =>
    mutate<{ to: string }>(
        `${PATH}/${encodeURIComponent(id)}/test`,
        "POST",
        {},
        "Couldn't send the test. Try again.",
    );

export const cancelBroadcastApi = (id: string) =>
    mutate<BroadcastDetail>(
        `${PATH}/${encodeURIComponent(id)}/cancel`,
        "POST",
        {},
        "Couldn't stop that. Try again.",
    );

export const deleteBroadcastApi = (id: string): Promise<CrmResult<unknown>> =>
    destroy(
        `${PATH}/${encodeURIComponent(id)}`,
        "Couldn't delete that draft. Try again.",
    );
