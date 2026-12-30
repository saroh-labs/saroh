// Run by `pnpm run check:module-pairs`.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";

import { findPairs, importsOf } from "./check-module-pairs.mjs";

test("reads runtime imports, not types or packages", () => {
    const source = `import { a } from "../a/a";
import type { T } from "../t/t";
import {
    b,
    type B,
} from "../b/b";
import "../side/effect";
import { x } from "@saroh/database";
export { c } from "../c/c";
export type { U } from "../u/u";
const d = await import("../d/d");
`;
    assert.deepEqual(importsOf(source), [
        "../a/a",
        "../b/b",
        "../side/effect",
        "../c/c",
        "../d/d",
    ]);
});

test("a pair needs a runtime import each way, through any files", (t) => {
    const root = mkdtempSync(join(tmpdir(), "module-pairs-"));
    t.after(() => rmSync(root, { recursive: true }));
    const files = {
        "orders/one.ts": 'import { b } from "../bookings/deep/two";',
        "bookings/deep/two.ts": "export const b = 1;",
        "bookings/three.ts": 'import { o } from "../orders/other";',
        // One way only, a type back, a test back: no pair.
        "jobs/jobs.ts": 'import type { O } from "../orders/one";',
        "jobs/jobs.spec.ts": 'import { o } from "../orders/one";',
        "orders/other.ts": 'import { j } from "../jobs/jobs";',
    };
    for (const [file, text] of Object.entries(files)) {
        mkdirSync(dirname(join(root, file)), { recursive: true });
        writeFileSync(join(root, file), text);
    }
    assert.deepEqual([...findPairs(root).keys()], ["bookings <-> orders"]);
});
