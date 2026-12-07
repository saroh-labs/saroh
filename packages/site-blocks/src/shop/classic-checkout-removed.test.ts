import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import * as siteBlocks from "../index";

/**
 * Classic's in-sheet checkout is gone (DEC-289, plan 2026-12-07-001 U17):
 * every look and Classic shop through the bag drawer, `/checkout` and
 * Order placed. Nothing in the merchant site or this package may bring the
 * old sheets back by importing them.
 */

const SRC = path.resolve(__dirname, "..");
const SITE_APP = path.resolve(__dirname, "../../../../apps/saroh.app");

const REMOVED = ["shop/checkout-sheet", "shop/bag-sheet"];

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

describe("Classic's in-sheet checkout stays removed", () => {
    it("has no files left", () => {
        for (const name of REMOVED) {
            for (const ext of [".ts", ".tsx"]) {
                expect(existsSync(path.join(SRC, name + ext))).toBe(false);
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
                return /from\s+["'][^"']*\/(checkout-sheet|bag-sheet)["']/.test(
                    text,
                );
            })
            .map((file) => path.relative(SRC, file));
        expect(found).toEqual([]);
    });

    it("exports none of the old Classic shop parts", () => {
        for (const name of ["ShopListing", "AddToBag", "OrderConfirmation"]) {
            expect(siteBlocks).not.toHaveProperty(name);
        }
    });
});
