"use server";

import type { CrmResult } from "@/lib/api/http";
import { mutate } from "@/lib/api/http";

/** The API's own check, again here: actions take any input. */
const KEY = /^card-expiring:[A-Za-z0-9_-]{1,64}:\d{4}-\d{2}-\d{2}$/;

/**
 * Keep the card-expiry banner closed on the person's account (DEC-290), so
 * it stays closed on their other devices. The API takes the person from the
 * session, never from here.
 */
export async function closeBannerAction(
    key: string,
): Promise<CrmResult<{ closed: string[] }>> {
    if (typeof key !== "string" || !KEY.test(key))
        return { ok: false, error: "That notice can't be closed." };
    return mutate<{ closed: string[] }>(
        "/me/notices-closed",
        "POST",
        { key },
        "Couldn't keep that closed",
    );
}
