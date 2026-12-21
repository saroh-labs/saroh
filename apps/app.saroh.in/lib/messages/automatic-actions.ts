"use server";

import { writeAsOrg } from "@/lib/api/assert-active-org";
import {
    saveAutomaticApi,
    sendSuggestedApi,
} from "@/lib/messages-automatic/service";

/**
 * Messages › Automatic messages' write (WA5, U7), from a React Query
 * screen with the tab's business last (DEC-259). Thin: the API decides who
 * may (`comms:manage`) and which template and blanks are valid.
 */
export async function saveAutomatic(
    rowKey: string,
    input: {
        enabled: boolean;
        templateId?: string;
        variableMap?: Record<string, string>;
    },
    orgId: string,
) {
    return writeAsOrg(orgId, () => saveAutomaticApi(rowKey, input));
}

/** Turn a row on with Saroh's own template (DEC-314): it goes to Meta. */
export async function sendSuggested(rowKey: string, orgId: string) {
    return writeAsOrg(orgId, () => sendSuggestedApi(rowKey));
}
