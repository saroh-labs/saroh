import "server-only";

import { apiFetch, orgBase } from "@/lib/api/http";

/**
 * The notices the signed-in person closed (DEC-290), as the API keeps them
 * on their account. An aid: unread is none, and the banner still honours
 * this browser's own close.
 */
export async function closedNotices(): Promise<string[]> {
    try {
        const base = await orgBase();
        if (!base) return [];
        const res = await apiFetch(`${base}/me/notices-closed`);
        if (!res.ok) return [];
        const data = (await res.json()) as { closed?: unknown } | null;
        return Array.isArray(data?.closed)
            ? data.closed.filter((k): k is string => typeof k === "string")
            : [];
    } catch {
        return [];
    }
}
