import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import * as bookingFlow from "./booking-flow";

/**
 * Classic's own booking page is gone (DEC-289 as amended 8 Dec, plan
 * 2026-12-07-001 U18): every site books in board C (`look-flow.tsx`).
 * Nothing in the merchant site or this package may bring its page, its
 * folding steps or its summary back by importing them.
 */

const HERE = __dirname;
const SRC = path.resolve(HERE, "..");
const SITE_APP = path.resolve(HERE, "../../../../apps/saroh.app");

const REMOVED = ["choose-steps", "summary", "flow-outcome"];

function files(dir: string, out: string[] = []): string[] {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === "node_modules" || entry.name.startsWith("."))
            continue;
        const file = path.join(dir, entry.name);
        if (entry.isDirectory()) files(file, out);
        else if (/\.(ts|tsx)$/.test(entry.name)) out.push(file);
    }
    return out;
}

describe("Classic's own booking page stays removed", () => {
    it("has no files left", () => {
        expect(existsSync(path.join(HERE, "steps"))).toBe(false);
        for (const name of REMOVED) {
            for (const ext of [".ts", ".tsx"]) {
                expect(existsSync(path.join(HERE, name + ext))).toBe(false);
            }
        }
    });

    it("is imported by no site page and no module here", () => {
        const dirs = [SRC, SITE_APP].filter((d) => existsSync(d));
        expect(dirs).toContain(SITE_APP);
        const found = dirs
            .flatMap((d) => files(d))
            .filter((file) => {
                const text = readFileSync(file, "utf8");
                return (
                    /from\s+["'][^"']*booking-flow\/steps\//.test(text) ||
                    /from\s+["']\.\/steps\//.test(text) ||
                    /from\s+["'][^"']*\/(choose-steps|flow-outcome)["']/.test(
                        text,
                    ) ||
                    (/from\s+["']\.\/summary["']/.test(text) &&
                        file.includes(`${path.sep}booking-flow${path.sep}`)) ||
                    /\bClassicBookingFlow\b/.test(text)
                );
            })
            .map((file) => path.relative(SRC, file))
            .filter(
                (file) => !file.endsWith("classic-booking-removed.test.ts"),
            );
        expect(found).toEqual([]);
    });

    it("exports only the board C page", () => {
        expect(bookingFlow).not.toHaveProperty("ClassicBookingFlow");
    });
});
