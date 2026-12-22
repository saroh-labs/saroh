/**
 * `customer links` (DEC-316): link old store customers and walk-in orders
 * with a phone to contacts, by the rule payments use. The rule and what it
 * counts are in customer-links.ts.
 *
 *     node apps/api.saroh.in/dist/cli/customer-links.cli.js            # dry run
 *     node apps/api.saroh.in/dist/cli/customer-links.cli.js --apply
 *
 * Run it once per environment after the migration that adds
 * `CustomerIdentityLink.matchedOn` (20270325090500_customer_link_match), in
 * a one-off container from the API's image with the API's DATABASE_URL,
 * never inside the serving API (DEV_LEARNINGS 20 Oct 2026). Dry run first,
 * then --apply. Safe to run again: a second --apply links nothing new.
 * Prints counts only.
 *
 * Built by hand rather than booting the app, so no job worker starts.
 */
import { prisma } from "@saroh/database";

import { backfillCustomerLinks, reportLines } from "./customer-links";

const TAG = "[customer-links]";

async function main(argv: string[]): Promise<number> {
    const unknown = argv.filter((a) => a !== "--apply" && a !== "--dry-run");
    if (unknown.length > 0) {
        console.error(
            `${TAG} usage: customer-links [--apply] (dry run without it)`,
        );
        return 2;
    }
    const dryRun = !argv.includes("--apply");
    const report = await backfillCustomerLinks(prisma, { dryRun });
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
