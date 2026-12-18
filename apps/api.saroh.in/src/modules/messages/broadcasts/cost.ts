import { phoneCountry, splitPhone } from "@saroh/block-contract";
import { prisma } from "@saroh/database";

/**
 * What Meta will charge for a broadcast (WA7): Meta's published rate for
 * the template's category in each person's country, in the WhatsApp
 * account's currency, from `WhatsAppRate` (filled by
 * `cli/whatsapp-rates-import.ts`; no rate is in the code). Money is
 * counted in integer millionths and leaves as strings. Saroh adds nothing.
 */

/** A rate's market: the ISO country, or this for Meta's "Other". */
export const OTHER_MARKET = "OTHER";

export interface EstimateLine {
    /** ISO country, or OTHER. */
    market: string;
    /** "India", "Other countries". */
    name: string;
    count: number;
    /** Per message; null when no rate is known. */
    rate: string | null;
    amount: string | null;
}

export interface Estimate {
    currency: string | null;
    category: string;
    lines: EstimateLine[];
    /** India's GST on Meta's charge; elsewhere Meta bills any tax itself. */
    tax: { label: string; amount: string | null };
    /** "About": null when some rate is missing. */
    total: string | null;
    /** Saroh's own line, kept so a change would show. */
    sarohCharge: string;
}

/** The market a number's rate is looked up by. */
export function marketOf(phone: string): string {
    const code = splitPhone(phone).country;
    return /^[A-Z]{2}$/.test(code) ? code : OTHER_MARKET;
}

/** Millionths as a decimal string with at least `min` places, trailing zeros past it trimmed. */
export function microsToString(micros: bigint, min = 2): string {
    const neg = micros < 0n;
    const abs = neg ? -micros : micros;
    const whole = abs / 1_000_000n;
    let frac = (abs % 1_000_000n).toString().padStart(6, "0");
    while (frac.length > min && frac.endsWith("0")) frac = frac.slice(0, -1);
    return `${neg ? "-" : ""}${whole}${frac ? `.${frac}` : ""}`;
}

/** Rounded to the cent, for an amount. */
const cents = (micros: bigint) =>
    microsToString(((micros + 5_000n) / 10_000n) * 10_000n, 2);

const GST_PERCENT = 18n;

export async function estimateCost(p: {
    currency: string | null;
    category: string;
    phones: string[];
    now: Date;
}): Promise<Estimate> {
    const counts = new Map<string, number>();
    for (const phone of p.phones) {
        const m = marketOf(phone);
        counts.set(m, (counts.get(m) ?? 0) + 1);
    }
    const rates = new Map<string, bigint>();
    if (p.currency) {
        const rows = await prisma.whatsAppRate.findMany({
            where: {
                currency: p.currency,
                category: p.category,
                effectiveFrom: { lte: p.now },
            },
            orderBy: { effectiveFrom: "desc" },
            select: { market: true, rateMicros: true },
        });
        for (const r of rows) {
            if (!rates.has(r.market)) rates.set(r.market, r.rateMicros);
        }
    }
    let subtotal = 0n;
    const lines: EstimateLine[] = [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([market, count]) => {
            const rate = rates.get(market) ?? rates.get(OTHER_MARKET) ?? null;
            const amount = rate === null ? null : rate * BigInt(count);
            if (amount !== null) subtotal += amount;
            return {
                market,
                name:
                    market === OTHER_MARKET
                        ? "Other countries"
                        : phoneCountry(market).code === market
                          ? phoneCountry(market).name
                          : market,
                count,
                rate: rate === null ? null : microsToString(rate, 2),
                amount: amount === null ? null : cents(amount),
            };
        });
    const gst = p.currency === "INR";
    const taxMicros = gst ? (subtotal * GST_PERCENT) / 100n : 0n;
    return {
        currency: p.currency,
        category: p.category,
        lines,
        tax: gst
            ? { label: `GST ${GST_PERCENT}%`, amount: cents(taxMicros) }
            : { label: "Tax", amount: null },
        total:
            lines.some((l) => l.rate === null) || !p.currency
                ? null
                : cents(subtotal + taxMicros),
        sarohCharge: "0",
    };
}

/**
 * How many people the number may start conversations with in a day, from
 * Meta's tier ("TIER_250", "TIER_1K", "TIER_UNLIMITED"); unknown counts as
 * the lowest tier. Null: no cap.
 */
export function dailyLimitOf(tier: unknown): number | null {
    const t = typeof tier === "string" ? tier.toUpperCase() : "";
    if (t.includes("UNLIMITED")) return null;
    const m = /TIER_(\d+)(K)?/.exec(t);
    if (!m) return 250;
    return Number(m[1]) * (m[2] ? 1000 : 1);
}

/** People the number started a template conversation with in the last day. */
export async function startedToday(
    organizationId: string,
    now: Date,
): Promise<number> {
    const rows = await prisma.conversationMessage.groupBy({
        by: ["conversationId"],
        where: {
            organizationId,
            direction: "OUT",
            kind: "TEMPLATE",
            status: { not: "FAILED" },
            createdAt: { gte: new Date(now.getTime() - 86_400_000) },
        },
    });
    return rows.length;
}
