import { COMPLETE_PROFILE_IDS } from "@saroh/templates";

/**
 * A render's `?profile=` (layout library U11): one of Complete's business
 * profiles, else none, so the render draws the template's first. Never
 * throws on what a link carries.
 */
export function templateProfileOf(
    value: string | string[] | undefined,
): string | undefined {
    return typeof value === "string" &&
        (COMPLETE_PROFILE_IDS as readonly string[]).includes(value)
        ? value
        : undefined;
}
