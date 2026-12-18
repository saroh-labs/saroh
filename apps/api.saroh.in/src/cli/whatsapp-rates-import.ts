import { PHONE_COUNTRIES } from "@saroh/block-contract";
import { prisma } from "@saroh/database";
import { parse } from "csv-parse/sync";

import { OTHER_MARKET } from "../modules/messages/broadcasts/cost";

/**
 * Meta's WhatsApp rate card, read from its CSV into `WhatsAppRate` (WA7).
 * No rate is kept in the code: the file is Meta's, downloaded by whoever
 * runs this. One row per market; a column per category ("Marketing",
 * "Utility", "Authentication", "Service"), decimals in the card's
 * currency; an optional "Currency" column, else `--currency`. A market is
 * a country by name or ISO code, or "Other". Meta's regional markets
 * ("Rest of Africa", …) are not countries: they are counted and left
 * out, so those numbers use "Other". The layout of Meta's file is as its
 * pricing page shows it, not yet checked against a downloaded card.
 */

export const RATE_CATEGORIES = [
    "MARKETING",
    "UTILITY",
    "AUTHENTICATION",
    "SERVICE",
] as const;

export interface RateRow {
    currency: string;
    market: string;
    category: string;
    rateMicros: bigint;
}

export interface ParsedRates {
    rows: RateRow[];
    /** Markets that are no country Saroh knows. */
    skippedMarkets: string[];
}

const byName = new Map(
    PHONE_COUNTRIES.map((c) => [c.name.toLowerCase(), c.code]),
);
const codes = new Set(PHONE_COUNTRIES.map((c) => c.code));

/** A market cell as a rate's market, or null when it is a region. */
export function marketCode(cell: string): string | null {
    const v = cell.trim();
    if (/^other$/i.test(v)) return OTHER_MARKET;
    if (codes.has(v.toUpperCase()) && v.length === 2) return v.toUpperCase();
    return byName.get(v.toLowerCase()) ?? null;
}

/** "0.0107" → 10700 millionths; null for blank, "n/a" or anything else. */
export function toMicros(cell: string): bigint | null {
    const m = /^\s*(\d+)(?:\.(\d{1,6}))?\s*$/.exec(cell);
    if (!m) return null;
    return (
        BigInt(m[1]) * 1_000_000n +
        BigInt(((m[2] as string | undefined) ?? "").padEnd(6, "0"))
    );
}

export function parseRates(
    csv: string,
    fallbackCurrency: string | null,
): ParsedRates {
    const records: Partial<Record<string, string>>[] = parse(csv, {
        columns: (h: string[]) => h.map((x) => x.trim().toUpperCase()),
        skip_empty_lines: true,
        trim: true,
        bom: true,
    });
    const out: ParsedRates = { rows: [], skippedMarkets: [] };
    for (const r of records) {
        const market = marketCode(r.MARKET ?? "");
        if (!market) {
            if (r.MARKET) out.skippedMarkets.push(r.MARKET);
            continue;
        }
        // An empty Currency cell means "the one given": `||`, not `??`.
        // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
        const currency = (r.CURRENCY || fallbackCurrency || "").toUpperCase();
        if (!/^[A-Z]{3}$/.test(currency)) {
            throw new Error("No currency: add --currency or a Currency column");
        }
        for (const category of RATE_CATEGORIES) {
            const micros = toMicros(r[category] ?? "");
            if (micros !== null) {
                out.rows.push({
                    currency,
                    market,
                    category,
                    rateMicros: micros,
                });
            }
        }
    }
    return out;
}

/** Writes the rates from `effectiveFrom`; running it again changes nothing. */
export async function importRates(
    rows: RateRow[],
    effectiveFrom: Date,
): Promise<number> {
    for (const r of rows) {
        await prisma.whatsAppRate.upsert({
            where: {
                currency_market_category_effectiveFrom: {
                    currency: r.currency,
                    market: r.market,
                    category: r.category,
                    effectiveFrom,
                },
            },
            create: { ...r, effectiveFrom },
            update: { rateMicros: r.rateMicros },
        });
    }
    return rows.length;
}
