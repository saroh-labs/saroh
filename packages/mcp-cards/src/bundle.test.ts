import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const root = join(__dirname, "..");

describe("cards.html", () => {
    it("is one page with no network: script and styles inline, both themes' tokens", () => {
        execFileSync(process.execPath, [join(root, "build.mjs")], {
            cwd: root,
            stdio: "ignore",
        });
        const html = readFileSync(join(root, "dist/cards.html"), "utf8");
        expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
        expect(html).toContain('<div id="root"></div>');
        expect(html).not.toMatch(/<script[^>]+src=/i);
        expect(html).not.toMatch(/<link[^>]+href=/i);
        expect(html).not.toMatch(/@import/);
        expect(html).toMatch(/\.dark\{--background:/);
        expect(html).toContain("ui/initialize");
    }, 60_000);
});
