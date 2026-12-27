import type { WaTemplateSend } from "./meta/wa-graph.port";

/**
 * How a broadcast's marketing template leaves (DEC-306, WA18): on the
 * standard Cloud API now; Meta's Marketing Messages API later is a new
 * adapter behind this port, nothing else changes.
 */
export const MARKETING_SENDER = Symbol("MARKETING_SENDER");

export interface MarketingSender {
    send(
        phoneNumberId: string,
        token: string,
        send: WaTemplateSend,
    ): Promise<{ messageId: string }>;
}
