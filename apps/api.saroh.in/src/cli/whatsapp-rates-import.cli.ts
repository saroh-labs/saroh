/**
 * `whatsapp rates import` (WA7): Meta's WhatsApp rate card CSV into
 * `WhatsAppRate`, the rates broadcast estimates use.
 *
 *     node apps/api.saroh.in/dist/cli/whatsapp-rates-import.cli.js <card.csv> --from=2027-01-01 [--currency=INR]
 *
 * `--from` is the day Meta's card starts; estimates switch to it that day.
 * Run once per currency card, in a one-off container from the API's image.
 * Prints counts only. Safe to run again.
 *
 * Built by hand rather than booting the app, so no job worker starts.
 */
import { readFileSync } from "node:fs";

import { prisma } from "@saroh/database";

import { importRates, parseRates } from "./whatsapp-rates-import";

const TAG = "[whatsapp-rates-import]";

export interface RatesArgs {
    file: string;
    from: Date;
    currency: string | null;
}

export function parseArgs(argv: readonly string[]): RatesArgs | null {
    let file: string | null = null;
    let from: Date | null = null;
    let currency: string | null = null;
    for (const arg of argv) {
        const f = /^--from=(\d{4}-\d{2}-\d{2})$/.exec(arg);
        const c = /^--currency=([A-Za-z]{3})$/.exec(arg);
        if (f) from = new Date(`${f[1]}T00:00:00Z`);
        else if (c) currency = c[1].toUpperCase();
        else if (!arg.startsWith("--") && !file) file = arg;
        else return null;
    }
    return file && from && !Number.isNaN(from.getTime())
        ? { file, from, currency }
        : null;
}

async function main(argv: string[]): Promise<number> {
    const args = parseArgs(argv);
    if (!args) {
        console.error(
            `${TAG} usage: whatsapp-rates-import <card.csv> --from=YYYY-MM-DD [--currency=XXX]`,
        );
        return 2;
    }
    const parsed = parseRates(readFileSync(args.file, "utf8"), args.currency);
    const written = await importRates(parsed.rows, args.from);
    console.info(
        `${TAG} rates written: ${written}, regional markets left out: ${parsed.skippedMarkets.length}`,
    );
    return 0;
}

if (require.main === module) {
    main(process.argv.slice(2))
        .then((code) => {
            process.exitCode = code;
        })
        .catch((error: unknown) => {
            console.error(
                `${TAG} failed: ${error instanceof Error ? error.message : "error"}`,
            );
            process.exitCode = 1;
        })
        .finally(() => {
            void prisma.$disconnect();
        });
}
