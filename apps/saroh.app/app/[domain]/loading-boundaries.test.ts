import { readdirSync } from "node:fs";
import path from "node:path";

import { isPrivateSitePath } from "@saroh/block-contract";
import { describe, expect, it } from "vitest";

/**
 * A public page renders before its first byte, so `notFound()` answers 404
 * (DEV_LEARNINGS, UX-071): a `loading.tsx` streams the page, sends 200 first
 * and draws the skeleton before the shop, which shifted `/shop` past the CLS
 * budget (8 Dec). Only private paths, never indexed, may hold one.
 */
function loadingPaths(dir: string, route = ""): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        if (entry.isFile())
            return entry.name === "loading.tsx" ? [route || "/"] : [];
        if (!entry.isDirectory()) return [];
        // A route group, `(listing)`, adds nothing to the address.
        const segment = /^\(.*\)$/.test(entry.name) ? "" : `/${entry.name}`;
        return loadingPaths(path.join(dir, entry.name), route + segment);
    });
}

describe("loading.tsx on a merchant's site", () => {
    it("sits only under a private path", () => {
        const found = loadingPaths(__dirname);
        expect(found.length).toBeGreaterThan(0);
        expect(found.filter((p) => !isPrivateSitePath(p))).toEqual([]);
    });
});
