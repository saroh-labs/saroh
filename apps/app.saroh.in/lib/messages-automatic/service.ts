import "server-only";

import { getJson, mutate, orgBase } from "@/lib/api/http";

import type { AutomaticRow, AutomaticView } from "./queries";

/** The Automatic messages API (WA5): reads `message:read`, the switch `comms:manage`. */
const PATH = "/inbox/automatic";

export async function readAutomatic(): Promise<AutomaticView | null> {
    const base = await orgBase();
    return base ? getJson<AutomaticView>(`${base}${PATH}`) : null;
}

export const saveAutomaticApi = (
    rowKey: string,
    input: {
        enabled: boolean;
        templateId?: string;
        variableMap?: Record<string, string>;
    },
) =>
    mutate<AutomaticRow>(
        `${PATH}/${encodeURIComponent(rowKey)}`,
        "PUT",
        input,
        "Couldn't save that. Try again.",
    );
