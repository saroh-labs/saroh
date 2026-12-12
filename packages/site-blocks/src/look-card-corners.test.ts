import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { shopPanel } from "./shop/look-shop";

/**
 * Screens drawn for the looks (shop, booking flow, account, product) round a
 * card with `rounded-site-s` / `rounded-site-photo`, never with the BUTTON's
 * radius: under Quiet that radius is a pill, so a card on it is an oval
 * (checkout's "Your order", 10 Dec 2026). A class string that paints a box
 * (a surface fill) on `rounded-[var(--site-radius)]` fails here.
 */
const LOOK_SCREENS = ["shop", "booking-flow", "account", "product", "blocks"];

function files(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return files(path);
        return name.endsWith(".tsx") && !name.includes(".test.") ? [path] : [];
    });
}

describe("look screens never draw a card on the button's radius", () => {
    it("no surface box uses rounded-[var(--site-radius)]", () => {
        const offenders: string[] = [];
        for (const dir of LOOK_SCREENS) {
            for (const file of files(join(__dirname, dir))) {
                for (const literal of readFileSync(file, "utf8").match(
                    /"[^"\n]*"/g,
                ) ?? []) {
                    if (
                        literal.includes("rounded-[var(--site-radius)]") &&
                        literal.includes("bg-site-surface")
                    ) {
                        offenders.push(`${file}: ${literal}`);
                    }
                }
            }
        }
        expect(offenders).toEqual([]);
    });

    it("Quiet's panel is a top rule with square ends, so the rule never bends", () => {
        expect(shopPanel("quiet")).not.toMatch(/rounded/);
        expect(shopPanel("folio")).toContain("rounded-site-s");
    });
});
