// The live catalogue check (7 Dec 2026, after the API shipped with every
// API row off on every plan). For each edition, each release switch its
// production site turns on that sells something on a plan must have that
// row on the published pricing page with at least one plan including it.
// `check-feature-release` reads the repo only; this reads each edition's
// public pricing over the network, so it runs on release day, not in the
// gate (FEATURE_RELEASE.md §2).
//
//   node scripts/check-catalogue-live.mjs
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
    FILES,
    parseJsonc,
    releaseSwitches,
    switchesOn,
} from "./check-feature-release.mjs";

/** The catalogue rows a switch sells; a switch not here (MCP, docs) is open to every plan. */
export const SELLS = {
    "ask-ai": ["ask-ai"],
    developers: ["api-keys", "api-secret", "webhooks"],
};

/** The problems with one edition's published catalogue for the switches it has on. */
export function checkCatalogue(edition, catalog, on) {
    const errors = [];
    const rows = new Map((catalog?.modules ?? []).map((m) => [m.id, m]));
    for (const key of on.filter((k) => k in SELLS)) {
        for (const id of SELLS[key]) {
            const row = rows.get(id);
            if (!row) {
                errors.push(
                    `${edition} ${key}: "${id}" isn't on the published pricing page (hidden or missing in admin › Plans)`,
                );
            } else if (!Object.values(row.cells ?? {}).some((c) => c?.inc)) {
                errors.push(
                    `${edition} ${key}: no plan includes "${id}" in the published catalogue`,
                );
            }
        }
    }
    return errors;
}

const EDITIONS = [
    { name: "India", site: FILES.wrangler, api: "https://api.saroh.in" },
    {
        name: "Global",
        site: FILES.techWrangler,
        api: "https://api.saroh.tech",
    },
];

async function main() {
    const root = join(dirname(fileURLToPath(import.meta.url)), "..");
    const read = (p) => readFileSync(join(root, p), "utf8");
    const switches = releaseSwitches(read(FILES.switches));
    const errors = [];
    for (const e of EDITIONS) {
        const on = switchesOn(
            parseJsonc(read(e.site)).env?.production?.vars,
            switches,
        );
        const res = await fetch(`${e.api}/public/pricing`);
        if (!res.ok) {
            errors.push(
                `${e.name}: ${e.api}/public/pricing answered ${res.status}`,
            );
            continue;
        }
        const { catalog } = await res.json();
        errors.push(...checkCatalogue(e.name, catalog, on));
    }
    if (errors.length > 0) {
        console.error(
            `catalogue-live: ${errors.length} problem(s):\n${errors.map((x) => `  ${x}`).join("\n")}`,
        );
        return 1;
    }
    console.log(
        "catalogue-live: every switch that sells something is on a plan",
    );
    return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    process.exitCode = await main();
}
