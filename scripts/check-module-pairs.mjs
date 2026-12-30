// No new pair of API modules that import each other (check:cycles sees files;
// two modules can still depend on each other through different files).
//
// Today's pairs are in scripts/module-pairs-baseline.json; a new one fails.
// Tests and `import type` are left out: neither ties the modules at runtime.
//
//   node scripts/check-module-pairs.mjs [--update]
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const STATIC =
    /^[ \t]*(?:import|export)\s+(?!type\s)(?:[^;"']*?\sfrom\s+)?["'](\.[^"']+)["']/gm;
const DYNAMIC = /\bimport\(\s*["'](\.[^"']+)["']/g;

/** Every relative path `source` imports at runtime. */
export const importsOf = (source) =>
    [STATIC, DYNAMIC].flatMap((re) =>
        [...source.matchAll(re)].map((m) => m[1]),
    );

/** "a <-> b" → one import each way, for modules that import each other. */
export function findPairs(root) {
    const edges = new Map(); // "a b" → the first file of a that imports b
    for (const file of readdirSync(root, { recursive: true }).sort()) {
        const [from, ...rest] = file.split(sep);
        if (!rest.length || !/(?<!\.spec|\.d)\.ts$/.test(file)) continue;
        const full = join(root, file);
        for (const path of importsOf(readFileSync(full, "utf8"))) {
            const to = relative(root, resolve(dirname(full), path)).split(
                sep,
            )[0];
            if (to === ".." || to === from || !existsSync(join(root, to)))
                continue;
            const edge = `${from} ${to}`;
            if (!edges.has(edge)) edges.set(edge, `${file} imports ${path}`);
        }
    }
    const pairs = new Map();
    for (const [edge, where] of edges) {
        const [a, b] = edge.split(" ");
        const back = edges.get(`${b} ${a}`);
        if (a < b && back) pairs.set(`${a} <-> ${b}`, [where, back]);
    }
    return pairs;
}

function main() {
    const root = join(import.meta.dirname, "../apps/api.saroh.in/src/modules");
    const file = join(import.meta.dirname, "module-pairs-baseline.json");
    const pairs = findPairs(root);
    // Nothing found means the scan broke, not that the code is clean.
    if (!pairs.size) throw new Error(`module-pairs: found none in ${root}`);

    if (process.argv.includes("--update")) {
        writeFileSync(
            file,
            `${JSON.stringify([...pairs.keys()].sort(), null, 4)}\n`,
        );
        console.log(`module-pairs: baseline written, ${pairs.size} pairs`);
        return;
    }
    const known = JSON.parse(readFileSync(file, "utf8"));
    const fresh = [...pairs].filter(([pair]) => !known.includes(pair));
    for (const [pair, where] of fresh)
        console.error(`New pair ${pair}:\n  ${where.join("\n  ")}`);
    if (fresh.length) {
        console.error(
            `\nmodule-pairs: ${fresh.length} new pair(s) of API modules import each other. Keep one direction: docs/patterns/backend-nestjs.md, "Between modules".`,
        );
        process.exitCode = 1;
        return;
    }
    console.log(`module-pairs: ${pairs.size} pairs, none new`);
    const gone = known.filter((pair) => !pairs.has(pair)).length;
    if (gone)
        console.log(
            `module-pairs: ${gone} went: shrink the baseline (node scripts/check-module-pairs.mjs --update)`,
        );
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
