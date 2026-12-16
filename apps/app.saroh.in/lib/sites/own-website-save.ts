import type { ApiResult } from "@/lib/api/failure";
import { toFailure } from "@/lib/api/failure";
import { apiFetch, orgBase } from "@/lib/api/http";

/**
 * "Use my own website" on or off (DEC-296 B). Owner or Admin
 * (`org:update`, 403 otherwise). It takes effect at once: the Saroh site
 * stops (or starts) being served; it isn't draft state. Server-only.
 */
export async function saveUsesOwnWebsite(
    on: boolean,
): Promise<ApiResult<{ usesOwnWebsite: boolean }>> {
    const fallback = on
        ? "Couldn't turn on your own website. Try again."
        : "Couldn't turn off your own website. Try again.";
    try {
        const base = await orgBase();
        if (!base) return { ok: false, error: "No active business." };
        const res = await apiFetch(`${base}/own-website`, {
            method: "PUT",
            body: JSON.stringify({ on }),
        });
        const body = (await res.json().catch(() => null)) as {
            usesOwnWebsite?: unknown;
        } | null;
        if (!res.ok) return toFailure(body, fallback);
        return {
            ok: true,
            data: { usesOwnWebsite: body?.usesOwnWebsite === true },
        };
    } catch {
        return { ok: false, error: fallback };
    }
}
