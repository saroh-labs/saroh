import "server-only";

import { moduleAccess } from "@/lib/modules/guard";

/** Whether Messages is on for the business; unknown counts as on, as the rail fails open. */
export async function messagesOn(): Promise<boolean> {
    const access = await moduleAccess("MESSAGES");
    return access.state === "available" || access.state === "unknown";
}

/**
 * The person's actions as Settings › API and AI apps offers them: with
 * Messages off its send and read rights are not offered on a new key
 * (DEC-057). The API still clamps every key to its maker's powers.
 */
export async function withoutOffModules(actions: string[]): Promise<string[]> {
    return (await messagesOn())
        ? actions
        : actions.filter((a) => !a.startsWith("message:"));
}
