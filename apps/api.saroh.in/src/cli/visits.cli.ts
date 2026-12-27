/**
 * `visits` (DEC-313): give every booking marked Came before visits were
 * kept its visit. The rule and what it counts are in visits.ts.
 *
 *     node apps/api.saroh.in/dist/cli/visits.cli.js            # dry run
 *     node apps/api.saroh.in/dist/cli/visits.cli.js --apply
 *
 * Run it once per environment after the migration that adds `Visit`, in a
 * one-off container from the API's image with the API's DATABASE_URL, never
 * inside the serving API (DEV_LEARNINGS 20 Oct 2026). Dry run first, then
 * --apply. Safe to run again: a second --apply adds nothing. Prints counts
 * only, and sends nothing.
 *
 * Built by hand rather than booting the app, so no job worker starts.
 */
import { prisma } from "@saroh/database";

import { backfillVisits, reportLines } from "./visits";

const TAG = "[visits]";

async function main(argv: string[]): Promise<number> {
    const unknown = argv.filter((a) => a !== "--apply" && a !== "--dry-run");
    if (unknown.length > 0) {
        console.error(`${TAG} usage: visits [--apply] (dry run without it)`);
        return 2;
    }
    const dryRun = !argv.includes("--apply");
    const report = await backfillVisits(prisma, { dryRun });
    for (const line of reportLines(report, dryRun)) {
        console.info(`${TAG} ${line}`);
    }
    return 0;
}

if (require.main === module) {
    main(process.argv.slice(2))
        .then((code) => {
            process.exitCode = code;
        })
        .catch((error: unknown) => {
            console.error(
                `${TAG} failed: ${error instanceof Error ? error.name : "error"}`,
            );
            process.exitCode = 1;
        })
        .finally(() => {
            void prisma.$disconnect();
        });
}
